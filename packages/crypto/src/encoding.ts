import { sha256 } from "@noble/hashes/sha2.js";
import {
  bytesToHex,
  decodeBase58,
  encodeBase58,
  hexToBytes,
  normalizeSolanaPubkey,
  SOLANA_MAINNET_EXTERNAL,
  type Hex,
  type SolanaPubkey,
} from "@grifum/config";
import {
  CANONICAL_AUTH_MESSAGE_BYTES,
  GRIFUM_AUTH_DOMAIN_V1,
  GrifumAuthAction,
} from "./constants.js";

const MAX_UINT64 = (1n << 64n) - 1n;
const MAX_UINT128 = (1n << 128n) - 1n;
const MAX_UINT256 = (1n << 256n) - 1n;
const SYSTEM_ZERO_PUBKEY = SOLANA_MAINNET_EXTERNAL.systemProgram;

export interface CanonicalAuthorizationInput {
  clusterId: bigint | number;
  vaultPda: SolanaPubkey;
  action: GrifumAuthAction;
  strategyReserve?: SolanaPubkey;
  protocolFeeBps?: number | bigint;
  targetPubkey: SolanaPubkey;
  primaryAmount: bigint;
  recipient: SolanaPubkey;
  minOutput: bigint;
  nonce: bigint;
  deadline: bigint;
  relayerFeeCap?: bigint;
  designatedRelayer?: SolanaPubkey;
}

export interface DecodedCanonicalAuthorization {
  domain: Hex;
  clusterId: bigint;
  vaultPda: SolanaPubkey;
  action: GrifumAuthAction;
  strategyReserve: SolanaPubkey;
  protocolFeeBps: number;
  targetPubkey: SolanaPubkey;
  primaryAmount: bigint;
  recipient: SolanaPubkey;
  minOutput: bigint;
  nonce: bigint;
  deadline: bigint;
  relayerFeeCap: bigint;
  designatedRelayer: SolanaPubkey;
  digest: Hex;
}

function assertUintRange(name: string, val: bigint, min: bigint, max: bigint): void {
  if (val < min || val > max) {
    throw new Error(`${name} (${val}) out of bounds [${min}, ${max}]`);
  }
}

function writePubkeyWord(buf: Uint8Array, wordIndex: number, pubkey: SolanaPubkey): void {
  const bytes = decodeBase58(pubkey);
  if (bytes.length !== 32) {
    throw new Error(`Pubkey word ${wordIndex} must decode to 32 bytes, got ${bytes.length}`);
  }
  buf.set(bytes, wordIndex * 32);
}

function writeUint256BeWord(buf: Uint8Array, wordIndex: number, value: bigint): void {
  let rem = value;
  const base = wordIndex * 32;
  for (let i = 31; i >= 0; i--) {
    buf[base + i] = Number(rem & 0xffn);
    rem >>= 8n;
  }
}

function readPubkeyWord(buf: Uint8Array, wordIndex: number): SolanaPubkey {
  const start = wordIndex * 32;
  return encodeBase58(buf.slice(start, start + 32));
}

function readUint256BeWord(buf: Uint8Array, wordIndex: number): bigint {
  const start = wordIndex * 32;
  let val = 0n;
  for (let i = 0; i < 32; i++) {
    val = (val << 8n) | BigInt(buf[start + i]!);
  }
  return val;
}

/**
 * Encodes a Grifum Solana vault authorization into a fixed 320-byte (10 x 32-byte) binary payload.
 *
 * Word layout:
 *   0 [0..32)    DOMAIN_TAG ("GRIFUM_SOL_PQ_V1_MLDSA44\0...\x01")
 *   1 [32..64)   packed (u64 clusterId << 24) | (u16 protocolFeeBps << 8) | u8 action (21 high zero bytes)
 *   2 [64..96)   Pubkey vaultPda (full 32-byte Solana PDA)
 *   3 [96..128)  Pubkey strategyReserve (full 32-byte Kamino reserve address)
 *   4 [128..160) Pubkey targetPubkey (USDC mint, new PkStateAccount PDA, or GrifumVaultProgram)
 *   5 [160..192) uint256 primaryAmount (atomic USDC units, cUSDC shares, or SHA-256 PkState commitment)
 *   6 [192..224) Pubkey recipient (destination Solana wallet or vault authority)
 *   7 [224..256) uint256 minOutput (minimum net USDC received after protocol yield burn & relayer fee)
 *   8 [256..288) packed (u64 nonce << 192) | (u64 deadline << 128) | u128 relayerFeeCap
 *   9 [288..320) Pubkey designatedRelayer (System Program 1111...1111 permits any Solana fee payer)
 */
export function encodeCanonicalAuthorization(
  input: CanonicalAuthorizationInput
): Uint8Array {
  const clusterId = BigInt(input.clusterId);
  assertUintRange("clusterId", clusterId, 1n, MAX_UINT64);

  if (
    input.action !== GrifumAuthAction.WITHDRAW_ASSETS &&
    input.action !== GrifumAuthAction.REDEEM_SHARES &&
    input.action !== GrifumAuthAction.ROTATE_PQ_KEY &&
    input.action !== GrifumAuthAction.ENROLL_VAULT
  ) {
    throw new Error(`Unsupported GrifumAuthAction: ${String(input.action)}`);
  }

  const vaultPda = normalizeSolanaPubkey("vaultPda", input.vaultPda);
  const strategyReserve = normalizeSolanaPubkey(
    "strategyReserve",
    input.strategyReserve ?? SYSTEM_ZERO_PUBKEY
  );
  const protocolFeeBps = BigInt(input.protocolFeeBps ?? 0);
  assertUintRange("protocolFeeBps", protocolFeeBps, 0n, 10_000n);

  const targetPubkey = normalizeSolanaPubkey("targetPubkey", input.targetPubkey);
  const recipient = normalizeSolanaPubkey("recipient", input.recipient);
  const designatedRelayer = normalizeSolanaPubkey(
    "designatedRelayer",
    input.designatedRelayer ?? SYSTEM_ZERO_PUBKEY
  );

  assertUintRange("primaryAmount", input.primaryAmount, 0n, MAX_UINT256);
  assertUintRange("minOutput", input.minOutput, 0n, MAX_UINT256);
  assertUintRange("nonce", input.nonce, 0n, MAX_UINT64);
  assertUintRange("deadline", input.deadline, 1n, MAX_UINT64);

  const relayerFeeCap = input.relayerFeeCap ?? 0n;
  assertUintRange("relayerFeeCap", relayerFeeCap, 0n, MAX_UINT128);

  if (
    (input.action === GrifumAuthAction.WITHDRAW_ASSETS ||
      input.action === GrifumAuthAction.REDEEM_SHARES) &&
    recipient === SYSTEM_ZERO_PUBKEY
  ) {
    throw new Error("Withdrawal or redemption recipient cannot be the all-zero System Program pubkey");
  }

  const word1Packed = (clusterId << 24n) | (protocolFeeBps << 8n) | BigInt(input.action);
  const word8Packed = (input.nonce << 192n) | (input.deadline << 128n) | relayerFeeCap;

  const out = new Uint8Array(CANONICAL_AUTH_MESSAGE_BYTES);
  out.set(hexToBytes(GRIFUM_AUTH_DOMAIN_V1), 0);
  writeUint256BeWord(out, 1, word1Packed);
  writePubkeyWord(out, 2, vaultPda);
  writePubkeyWord(out, 3, strategyReserve);
  writePubkeyWord(out, 4, targetPubkey);
  writeUint256BeWord(out, 5, input.primaryAmount);
  writePubkeyWord(out, 6, recipient);
  writeUint256BeWord(out, 7, input.minOutput);
  writeUint256BeWord(out, 8, word8Packed);
  writePubkeyWord(out, 9, designatedRelayer);

  return out;
}

export function decodeCanonicalAuthorization(
  message: Uint8Array | Hex
): DecodedCanonicalAuthorization {
  const bytes = typeof message === "string" ? hexToBytes(message) : message;
  if (bytes.length !== CANONICAL_AUTH_MESSAGE_BYTES) {
    throw new Error(
      `Canonical authorization must be ${CANONICAL_AUTH_MESSAGE_BYTES} bytes, got ${bytes.length}`
    );
  }

  const domain = bytesToHex(bytes.slice(0, 32));
  if (domain.toLowerCase() !== GRIFUM_AUTH_DOMAIN_V1.toLowerCase()) {
    throw new Error(`Invalid authorization domain tag: ${domain}`);
  }

  const word1Start = 32;
  for (let i = 0; i < 21; i++) {
    if (bytes[word1Start + i] !== 0) {
      throw new Error("Non-zero high padding in cluster/fee/action word");
    }
  }
  const word1 = readUint256BeWord(bytes, 1);
  const actionRaw = word1 & 0xffn;
  if (actionRaw < 1n || actionRaw > 4n) {
    throw new Error(`Invalid authorization action code: ${actionRaw}`);
  }
  const action = Number(actionRaw) as GrifumAuthAction;
  const feeBpsRaw = (word1 >> 8n) & 0xffffn;
  if (feeBpsRaw > 10_000n) {
    throw new Error(`Invalid protocolFeeBps in authorization: ${feeBpsRaw}`);
  }
  const clusterId = (word1 >> 24n) & MAX_UINT64;
  if (clusterId === 0n) {
    throw new Error("Invalid zero clusterId in authorization");
  }

  const vaultPda = readPubkeyWord(bytes, 2);
  const strategyReserve = readPubkeyWord(bytes, 3);
  const targetPubkey = readPubkeyWord(bytes, 4);
  const primaryAmount = readUint256BeWord(bytes, 5);
  const recipient = readPubkeyWord(bytes, 6);
  const minOutput = readUint256BeWord(bytes, 7);

  const meta = readUint256BeWord(bytes, 8);
  const nonce = (meta >> 192n) & MAX_UINT64;
  const deadline = (meta >> 128n) & MAX_UINT64;
  const relayerFeeCap = meta & MAX_UINT128;

  const designatedRelayer = readPubkeyWord(bytes, 9);

  return {
    domain,
    clusterId,
    vaultPda,
    action,
    strategyReserve,
    protocolFeeBps: Number(feeBpsRaw),
    targetPubkey,
    primaryAmount,
    recipient,
    minOutput,
    nonce,
    deadline,
    relayerFeeCap,
    designatedRelayer,
    digest: bytesToHex(sha256(bytes)),
  };
}
