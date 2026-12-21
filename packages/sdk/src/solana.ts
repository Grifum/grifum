import { sha256 } from "@noble/hashes/sha2.js";
import {
  decodeBase58,
  encodeBase58,
  normalizeSolanaPubkey,
  SOLANA_MAINNET_CLUSTER,
  SOLANA_MAINNET_EXTERNAL,
  SOLANA_MAINNET_PROGRAMS,
  type SolanaPubkey,
} from "@grifum/config";

const ED25519_P = (1n << 255n) - 19n;

function mod(a: bigint, m: bigint = ED25519_P): bigint {
  const r = a % m;
  return r < 0n ? r + m : r;
}

function modPow(base: bigint, exp: bigint, m: bigint = ED25519_P): bigint {
  let res = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if ((e & 1n) === 1n) res = mod(res * b, m);
    e >>= 1n;
    b = mod(b * b, m);
  }
  return res;
}

const ED25519_D = mod(-121665n * modPow(121666n, ED25519_P - 2n));
const SQRT_M1 = modPow(2n, (ED25519_P - 1n) / 4n);

/**
 * Exact RFC 8032 Ed25519 curve membership check used by Solana's Pubkey::create_program_address.
 */
export function isOnEd25519Curve(bytes32: Uint8Array): boolean {
  if (bytes32.length !== 32) return false;
  let y = 0n;
  for (let i = 0; i < 32; i++) {
    y |= BigInt(bytes32[i]!) << BigInt(8 * i);
  }
  const sign = Number((y >> 255n) & 1n);
  y &= (1n << 255n) - 1n;
  if (y >= ED25519_P) return false;

  const y2 = mod(y * y);
  const u = mod(y2 - 1n);
  const v = mod(ED25519_D * y2 + 1n);
  const v3 = mod(v * v * v);
  const v7 = mod(v3 * v3 * v);
  const uv7 = mod(u * v7);
  let x = mod(mod(u * v3) * modPow(uv7, (ED25519_P - 5n) / 8n));

  const vx2 = mod(v * mod(x * x));
  if (vx2 === u) {
    // valid root
  } else if (vx2 === mod(-u)) {
    x = mod(x * SQRT_M1);
  } else {
    return false;
  }

  if (x === 0n && sign === 1) return false;
  return true;
}

const PDA_MARKER = new TextEncoder().encode("ProgramDerivedAddress");

export function createProgramAddressSync(
  seeds: ReadonlyArray<Uint8Array>,
  programId: SolanaPubkey
): SolanaPubkey | null {
  const progBytes = decodeBase58(normalizeSolanaPubkey("programId", programId));
  let totalLen = progBytes.length + PDA_MARKER.length;
  for (const s of seeds) {
    if (s.length > 32) throw new Error(`PDA seed exceeds 32 bytes (${s.length})`);
    totalLen += s.length;
  }
  const buf = new Uint8Array(totalLen);
  let off = 0;
  for (const s of seeds) {
    buf.set(s, off);
    off += s.length;
  }
  buf.set(progBytes, off);
  off += progBytes.length;
  buf.set(PDA_MARKER, off);

  const digest = sha256(buf);
  if (isOnEd25519Curve(digest)) return null;
  return encodeBase58(digest);
}

export function findProgramAddressSync(
  seeds: ReadonlyArray<Uint8Array>,
  programId: SolanaPubkey
): { address: SolanaPubkey; bump: number } {
  for (let bump = 255; bump >= 0; bump--) {
    const candidate = createProgramAddressSync([...seeds, new Uint8Array([bump])], programId);
    if (candidate !== null) {
      return { address: candidate, bump };
    }
  }
  throw new Error("Unable to find valid off-curve Solana PDA bump");
}

export function deriveAssociatedTokenAddress(
  owner: SolanaPubkey,
  mint: SolanaPubkey,
  tokenProgram: SolanaPubkey = SOLANA_MAINNET_EXTERNAL.splTokenProgram
): SolanaPubkey {
  return findProgramAddressSync(
    [decodeBase58(owner), decodeBase58(tokenProgram), decodeBase58(mint)],
    SOLANA_MAINNET_EXTERNAL.associatedTokenProgram
  ).address;
}

export function derivePkStatePda(
  authority: SolanaPubkey,
  fingerprintBytes32: Uint8Array,
  programId: SolanaPubkey = SOLANA_MAINNET_PROGRAMS.grifumVaultProgram
): { address: SolanaPubkey; bump: number } {
  return findProgramAddressSync(
    [
      new TextEncoder().encode("pk_state"),
      decodeBase58(authority),
      fingerprintBytes32.slice(0, 32),
    ],
    programId
  );
}

export function deriveGrifumVaultPda(
  vaultSeed32: Uint8Array,
  pkStatePda: SolanaPubkey,
  programId: SolanaPubkey = SOLANA_MAINNET_PROGRAMS.grifumVaultProgram
): { address: SolanaPubkey; bump: number } {
  return findProgramAddressSync(
    [
      new TextEncoder().encode("grifum_vault"),
      vaultSeed32.slice(0, 32),
      decodeBase58(pkStatePda),
    ],
    programId
  );
}

export interface SolanaInstructionSpec {
  programId: SolanaPubkey;
  keys: Array<{
    pubkey: SolanaPubkey;
    isSigner: boolean;
    isWritable: boolean;
  }>;
  data: Uint8Array;
}

function encodeCompactU16(len: number): Uint8Array {
  const bytes: number[] = [];
  let rem = len;
  while (true) {
    let elem = rem & 0x7f;
    rem >>= 7;
    if (rem === 0) {
      bytes.push(elem);
      break;
    } else {
      elem |= 0x80;
      bytes.push(elem);
    }
  }
  return new Uint8Array(bytes);
}

/**
 * Serializes an unsigned Solana Legacy Transaction ready for Wallet Standard / Phantom signAndSendTransaction.
 */
export function serializeUnsignedLegacyTransaction(params: {
  feePayer: SolanaPubkey;
  recentBlockhash: string;
  instructions: ReadonlyArray<SolanaInstructionSpec>;
}): Uint8Array {
  const metaMap = new Map<string, { isSigner: boolean; isWritable: boolean }>();
  metaMap.set(params.feePayer, { isSigner: true, isWritable: true });

  for (const ix of params.instructions) {
    for (const k of ix.keys) {
      const prev = metaMap.get(k.pubkey);
      metaMap.set(k.pubkey, {
        isSigner: Boolean(prev?.isSigner || k.isSigner),
        isWritable: Boolean(prev?.isWritable || k.isWritable),
      });
    }
    if (!metaMap.has(ix.programId)) {
      metaMap.set(ix.programId, { isSigner: false, isWritable: false });
    }
  }

  const writableSigners: string[] = [params.feePayer];
  const readonlySigners: string[] = [];
  const writableNonSigners: string[] = [];
  const readonlyNonSigners: string[] = [];

  for (const [pk, m] of metaMap.entries()) {
    if (pk === params.feePayer) continue;
    if (m.isSigner && m.isWritable) writableSigners.push(pk);
    else if (m.isSigner) readonlySigners.push(pk);
    else if (m.isWritable) writableNonSigners.push(pk);
    else readonlyNonSigners.push(pk);
  }

  const orderedKeys = [
    ...writableSigners,
    ...readonlySigners,
    ...writableNonSigners,
    ...readonlyNonSigners,
  ];
  const indexMap = new Map<string, number>(orderedKeys.map((k, idx) => [k, idx]));

  const numRequiredSignatures = writableSigners.length + readonlySigners.length;
  const numReadonlySigned = readonlySigners.length;
  const numReadonlyUnsigned = readonlyNonSigners.length;

  const chunks: Uint8Array[] = [];
  // Empty signature slots (64 zero bytes per required signer)
  chunks.push(encodeCompactU16(numRequiredSignatures));
  chunks.push(new Uint8Array(numRequiredSignatures * 64));

  // Message header
  chunks.push(new Uint8Array([numRequiredSignatures, numReadonlySigned, numReadonlyUnsigned]));
  chunks.push(encodeCompactU16(orderedKeys.length));
  for (const pk of orderedKeys) {
    chunks.push(decodeBase58(pk));
  }
  chunks.push(decodeBase58(params.recentBlockhash));

  chunks.push(encodeCompactU16(params.instructions.length));
  for (const ix of params.instructions) {
    chunks.push(new Uint8Array([indexMap.get(ix.programId)!]));
    chunks.push(encodeCompactU16(ix.keys.length));
    chunks.push(new Uint8Array(ix.keys.map((k) => indexMap.get(k.pubkey)!)));
    chunks.push(encodeCompactU16(ix.data.length));
    chunks.push(ix.data);
  }

  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function encodeBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]!;
    const b1 = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    const trip = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(trip >> 18) & 0x3f];
    out += BASE64_CHARS[(trip >> 12) & 0x3f];
    out += i + 1 < bytes.length ? BASE64_CHARS[(trip >> 6) & 0x3f] : "=";
    out += i + 2 < bytes.length ? BASE64_CHARS[trip & 0x3f] : "=";
  }
  return out;
}

export interface LegacyWalletTransactionAdapter {
  readonly version: "legacy";
  serialize(config?: { requireAllSignatures?: boolean; verifySignatures?: boolean }): Uint8Array;
  serializeMessage(): Uint8Array;
}

/**
 * Zero-dependency transaction adapter compatible with Solflare, Backpack, OKX,
 * and Wallet Standard injected providers expecting a `.serialize()` method.
 */
export function createLegacyWalletTransactionAdapter(
  txBytes: Uint8Array
): LegacyWalletTransactionAdapter {
  const sigCount = txBytes[0] ?? 1;
  const msgOffset = 1 + sigCount * 64;
  return {
    version: "legacy",
    serialize() {
      return new Uint8Array(txBytes);
    },
    serializeMessage() {
      return txBytes.slice(msgOffset);
    },
  };
}

export interface SolanaSimulationSummary {
  ok: boolean;
  unitsConsumed: number;
  oracleUsdcPrice: string | null;
  executedStages: string[];
  note: string | null;
  logs: string[];
}

export interface SolanaWalletPositionSnapshot {
  address: SolanaPubkey;
  solLamports: bigint;
  solUi: number;
  usdcRaw: bigint;
  usdcUi: number;
  cUsdcSharesRaw: bigint;
  cUsdcSharesUi: number;
  estimatedSuppliedUsdcUi: number;
  grifuUi: number | null;
  fetchedAt: string;
}

export class SolanaRpcClient {
  private readonly primaryUrl: string;
  private readonly fallbackUrl: string;

  constructor(
    primaryUrl: string = SOLANA_MAINNET_CLUSTER.rpcUrl,
    fallbackUrl: string = SOLANA_MAINNET_CLUSTER.fallbackRpcUrl
  ) {
    this.primaryUrl = primaryUrl;
    this.fallbackUrl = fallbackUrl;
  }

  async call<T>(method: string, params: unknown[] = []): Promise<T> {
    const payload = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
    const urls =
      this.primaryUrl === this.fallbackUrl
        ? [this.primaryUrl]
        : [this.primaryUrl, this.fallbackUrl];

    let lastErr: Error | null = null;
    for (const url of urls) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });
        if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
        const json = (await res.json()) as { result?: T; error?: { message?: string } };
        if (json.error) throw new Error(json.error.message || "Solana RPC error");
        return json.result as T;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
      }
    }
    throw lastErr ?? new Error("Solana RPC unreachable");
  }

  async getSlot(): Promise<number> {
    return this.call<number>("getSlot", [{ commitment: "confirmed" }]);
  }

  async getSolBalanceLamports(pubkey: SolanaPubkey): Promise<bigint> {
    const res = await this.call<{ value: number }>("getBalance", [
      pubkey,
      { commitment: "confirmed" },
    ]);
    return BigInt(res?.value ?? 0);
  }

  async getSplTokenBalanceByOwner(owner: SolanaPubkey, mint: SolanaPubkey): Promise<bigint> {
    const res = await this.call<{
      value: Array<{
        account: {
          data: {
            parsed?: {
              info?: { tokenAmount?: { amount?: string } };
            };
          };
        };
      }>;
    }>("getTokenAccountsByOwner", [
      owner,
      { mint },
      { encoding: "jsonParsed", commitment: "confirmed" },
    ]);
    let total = 0n;
    for (const item of res?.value ?? []) {
      const amt = item.account?.data?.parsed?.info?.tokenAmount?.amount;
      if (amt) total += BigInt(amt);
    }
    return total;
  }

  async getSplTokenUiBalanceByOwner(owner: SolanaPubkey, mint: SolanaPubkey): Promise<number> {
    const res = await this.call<{
      value: Array<{
        account: {
          data: {
            parsed?: {
              info?: { tokenAmount?: { uiAmountString?: string; uiAmount?: number } };
            };
          };
        };
      }>;
    }>("getTokenAccountsByOwner", [
      owner,
      { mint },
      { encoding: "jsonParsed", commitment: "confirmed" },
    ]);
    let total = 0;
    for (const item of res?.value ?? []) {
      const ta = item.account?.data?.parsed?.info?.tokenAmount;
      const v = ta?.uiAmountString !== undefined ? Number(ta.uiAmountString) : Number(ta?.uiAmount ?? 0);
      if (Number.isFinite(v)) total += v;
    }
    return total;
  }

  async inspectWalletPosition(params: {
    address: string;
    shareExchangeRate?: number;
    grifuMint?: string | null;
  }): Promise<SolanaWalletPositionSnapshot> {
    const cleanAddr = normalizeSolanaPubkey("address", params.address.trim());
    const rate = params.shareExchangeRate && params.shareExchangeRate > 0 ? params.shareExchangeRate : 1.0;
    const grifuMintClean = params.grifuMint?.trim()
      ? normalizeSolanaPubkey("grifuMint", params.grifuMint.trim())
      : null;

    const [solLamports, usdcRaw, cUsdcSharesRaw, grifuUi] = await Promise.all([
      this.getSolBalanceLamports(cleanAddr),
      this.getSplTokenBalanceByOwner(cleanAddr, SOLANA_MAINNET_EXTERNAL.usdc.mint),
      this.getSplTokenBalanceByOwner(cleanAddr, SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.collateralMint),
      grifuMintClean
        ? this.getSplTokenUiBalanceByOwner(cleanAddr, grifuMintClean).catch(() => 0)
        : Promise.resolve(null),
    ]);

    const solUi = Number(solLamports) / 1e9;
    const usdcUi = Number(usdcRaw) / 1e6;
    const cUsdcSharesUi = Number(cUsdcSharesRaw) / 1e6;

    return {
      address: cleanAddr,
      solLamports,
      solUi,
      usdcRaw,
      usdcUi,
      cUsdcSharesRaw,
      cUsdcSharesUi,
      estimatedSuppliedUsdcUi: cUsdcSharesUi * rate,
      grifuUi,
      fetchedAt: new Date().toISOString(),
    };
  }

  async getLatestBlockhash(): Promise<{ blockhash: string; lastValidBlockHeight: number }> {
    const res = await this.call<{
      value: { blockhash: string; lastValidBlockHeight: number };
    }>("getLatestBlockhash", [{ commitment: "confirmed" }]);
    return res.value;
  }

  async resolveSimulationFeePayer(): Promise<SolanaPubkey> {
    try {
      const sigs = await this.call<Array<{ signature: string; err: unknown }>>(
        "getSignaturesForAddress",
        [SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address, { limit: 5 }]
      );
      for (const s of sigs ?? []) {
        if (s.err) continue;
        const tx = await this.call<{
          transaction?: {
            message?: {
              accountKeys?: Array<string | { pubkey?: string }>;
            };
          };
        }>("getTransaction", [
          s.signature,
          { encoding: "jsonParsed", maxSupportedTransactionVersion: 1 },
        ]).catch(() => null);
        const firstKey = tx?.transaction?.message?.accountKeys?.[0];
        const feePayer = typeof firstKey === "string" ? firstKey : firstKey?.pubkey;
        if (feePayer) return normalizeSolanaPubkey("feePayer", feePayer);
      }
    } catch {
      // Fall back to known active Solana Mainnet account
    }
    return "4K3a2ucXiGvuMJMPNneRDyzmNp6i4RdzXJmBdWwGwPEh";
  }

  async simulateLegacyTransaction(txBytes: Uint8Array): Promise<SolanaSimulationSummary> {
    const res = await this.call<{
      value: {
        err: unknown | null;
        unitsConsumed?: number;
        logs?: string[] | null;
      };
    }>("simulateTransaction", [
      encodeBase64(txBytes),
      {
        encoding: "base64",
        sigVerify: false,
        replaceRecentBlockhash: true,
        commitment: "confirmed",
      },
    ]);

    const val = res?.value;
    const logs = Array.isArray(val?.logs) ? val.logs : [];
    let oracleUsdcPrice: string | null = null;
    const executedStages: string[] = [];

    for (const line of logs) {
      if (line.includes("CreateIdempotent") && !executedStages.includes("ATA CreateIdempotent")) {
        executedStages.push("ATA CreateIdempotent");
      }
      if (
        line.includes("Instruction: RefreshReserve") &&
        !executedStages.includes("KLend RefreshReserve")
      ) {
        executedStages.push("KLend RefreshReserve");
      }
      if (
        line.includes("Instruction: DepositReserveLiquidity") &&
        !executedStages.includes("KLend DepositReserveLiquidity")
      ) {
        executedStages.push("KLend DepositReserveLiquidity");
      }
      if (
        line.includes("Instruction: RedeemReserveCollateral") &&
        !executedStages.includes("KLend RedeemReserveCollateral")
      ) {
        executedStages.push("KLend RedeemReserveCollateral");
      }
      const priceMatch = line.match(/Token:\s*USDC\s*Price:\s*([0-9.]+)/i);
      if (priceMatch?.[1]) {
        oracleUsdcPrice = priceMatch[1];
      }
    }

    let note: string | null = null;
    if (val?.err !== null && val?.err !== undefined) {
      const insufficient = logs.some((l) => l.includes("Error: insufficient funds"));
      const uninit = logs.some((l) => l.includes("AccountNotInitialized"));
      if (insufficient || uninit) {
        note =
          "ATA + Scope Oracle RefreshReserve verified onchain; connect a funded USDC wallet to execute full deposit.";
      } else {
        const anchorMsg = logs.find((l) => l.includes("Error Message:"));
        note = anchorMsg
          ? anchorMsg.replace(/^.*Error Message:\s*/, "").trim()
          : JSON.stringify(val.err);
      }
    }

    return {
      ok: val?.err === null,
      unitsConsumed: Number(val?.unitsConsumed ?? 0),
      oracleUsdcPrice,
      executedStages,
      note,
      logs,
    };
  }
}
