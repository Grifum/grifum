import { describe, expect, it } from "vitest";
import { SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import {
  GrifumAuthAction,
  MLDSA44_LATTICE,
  ML_DSA_SPECS,
  createDeviceTransferEnvelope,
  createEncryptedBackup,
  decodeCanonicalAuthorization,
  generateDeviceTransferKemKeyPair,
  generatePqKeyPair,
  openDeviceTransferEnvelope,
  prepareMlDsa44PkState,
  restoreEncryptedBackup,
  signVaultAuthorization,
  verifyPkStateMatchesPublicKey,
  verifyPqSignature,
} from "../src/index.js";

describe("@grifum/crypto Solana post-quantum suite", () => {
  it("generates ML-DSA-44 keypair, 20,552B PkStateAccount, and verifies 320B Solana PDA authorization", () => {
    const seed = new Uint8Array(32).fill(0x42);
    const kp = generatePqKeyPair("ML-DSA-44", seed);
    expect(kp.publicKey.length).toBe(ML_DSA_SPECS["ML-DSA-44"].publicKeyBytes);
    expect(kp.secretKey.length).toBe(ML_DSA_SPECS["ML-DSA-44"].secretKeyBytes);

    const pkState = prepareMlDsa44PkState(kp.publicKey, kp.seed);
    expect(pkState.bytes.length).toBe(MLDSA44_LATTICE.PK_STATE_BYTES);
    const stateCheck = verifyPkStateMatchesPublicKey(kp.publicKey, pkState.bytes, kp.seed);
    expect(stateCheck.valid).toBe(true);
    expect(stateCheck.expectedCommitment).toBe(pkState.commitment);

    const signed = signVaultAuthorization(
      {
        clusterId: 101,
        vaultPda: SOLANA_MAINNET_PROGRAMS.grifumVaultProgram,
        action: GrifumAuthAction.WITHDRAW_ASSETS,
        strategyReserve: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address,
        protocolFeeBps: 300,
        targetPubkey: SOLANA_MAINNET_EXTERNAL.usdc.mint,
        primaryAmount: 5_000_000_000n,
        recipient: SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.authority,
        minOutput: 4_995_000_000n,
        nonce: 7n,
        deadline: 1_950_000_000n,
      },
      kp.secretKey
    );

    expect(signed.message.length).toBe(320);
    expect(signed.signature.length).toBe(2420);
    expect(verifyPqSignature(signed.signature, signed.message, kp.publicKey)).toBe(true);

    const tampered = new Uint8Array(signed.signature);
    tampered[128] = (tampered[128] ?? 0) ^ 0x01;
    expect(verifyPqSignature(tampered, signed.message, kp.publicKey)).toBe(false);

    const decoded = decodeCanonicalAuthorization(signed.message);
    expect(decoded.clusterId).toBe(101n);
    expect(decoded.vaultPda).toBe(SOLANA_MAINNET_PROGRAMS.grifumVaultProgram);
    expect(decoded.strategyReserve).toBe(SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address);
    expect(decoded.protocolFeeBps).toBe(300);
    expect(decoded.targetPubkey).toBe(SOLANA_MAINNET_EXTERNAL.usdc.mint);
    expect(decoded.primaryAmount).toBe(5_000_000_000n);
    expect(decoded.nonce).toBe(7n);
  });

  it("seals and restores Argon2id + AES-256-GCM backups and ML-KEM-768 transfer envelopes", async () => {
    const kp = generatePqKeyPair("ML-DSA-44", new Uint8Array(32).fill(0x19));
    const backup = await createEncryptedBackup(kp, "correct-horse-solana-vault", "test");
    const restored = await restoreEncryptedBackup(backup, "correct-horse-solana-vault");
    expect(restored.publicKeyHex).toBe(kp.publicKeyHex);
    expect(restored.fingerprint).toBe(kp.fingerprint);

    const kem = generateDeviceTransferKemKeyPair(new Uint8Array(64).fill(0x77));
    const env = createDeviceTransferEnvelope(kp, kem.publicKey);
    const opened = openDeviceTransferEnvelope(env, kem, kp.fingerprint);
    expect(opened.publicKeyHex).toBe(kp.publicKeyHex);
  });
});
