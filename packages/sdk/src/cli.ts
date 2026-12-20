#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  formatUnits,
  hexToBytes,
  normalizeSolanaPubkey,
  parseUnits,
  SOLANA_MAINNET_CLUSTER,
  SOLANA_MAINNET_EXTERNAL,
  SOLANA_MAINNET_PROGRAMS,
} from "@grifum/config";
import {
  GrifumAuthAction,
  createEncryptedBackup,
  decodeCanonicalAuthorization,
  generatePqKeyPair,
  prepareMlDsa44PkState,
  restoreEncryptedBackup,
  signVaultAuthorization,
  verifyPqSignature,
  zeroizeBytes,
  type EncryptedRecoveryBackupV1,
} from "@grifum/crypto";
import { deriveGrifumVaultPda, derivePkStatePda } from "./solana.js";
import { fetchLiveSolanaKaminoTelemetry } from "./kamino.js";
import { splitMlDsaSignatureIntoMtuChunks } from "./vault-client.js";

function parseArgs(argv: string[]): { cmd: string; opts: Record<string, string> } {
  const cmd = (argv[0] || "help").trim();
  const opts: Record<string, string> = {};
  for (let i = 1; i < argv.length; i++) {
    const raw = argv[i]!;
    if (raw.includes("=")) {
      const idx = raw.indexOf("=");
      const k = raw.slice(0, idx).replace(/^-+/, "");
      opts[k] = raw.slice(idx + 1);
    } else if (raw.startsWith("-")) {
      const k = raw.replace(/^-+/, "");
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        opts[k] = next;
        i++;
      } else {
        opts[k] = "true";
      }
    }
  }
  return { cmd, opts };
}

async function main() {
  const { cmd, opts } = parseArgs(process.argv.slice(2));

  if (cmd === "keygen") {
    const outPath = path.resolve(opts.out || "./grifum-vault-backup.json");
    const passphrase = opts.passphrase || "";
    const authority = opts.authority || SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.authority;
    const kp = generatePqKeyPair("ML-DSA-44");
    const pkState = prepareMlDsa44PkState(kp.publicKey, kp.seed);
    const backup = await createEncryptedBackup(kp, passphrase, "interactive");
    fs.writeFileSync(outPath, JSON.stringify(backup, null, 2) + "\n", "utf8");

    const fpBytes = hexToBytes(kp.fingerprint);
    const pkPda = derivePkStatePda(authority, fpBytes);
    const vaultPda = deriveGrifumVaultPda(fpBytes, pkPda.address);

    zeroizeBytes(kp.secretKey);
    zeroizeBytes(kp.seed);

    console.log(
      JSON.stringify(
        {
          ok: true,
          backupFile: outPath,
          algorithm: "ML-DSA-44",
          fingerprint: kp.fingerprint,
          pkStateBytes: pkState.bytes.length,
          pkStateSha256: pkState.commitment,
          derivedPkStatePda: pkPda.address,
          derivedVaultPda: vaultPda.address,
        },
        null,
        2
      )
    );
    return;
  }

  if (cmd === "verify-backup") {
    const backupPath = path.resolve(opts.backup || "./grifum-vault-backup.json");
    const passphrase = opts.passphrase || "";
    const envelope = JSON.parse(fs.readFileSync(backupPath, "utf8")) as EncryptedRecoveryBackupV1;
    const restored = await restoreEncryptedBackup(envelope, passphrase);
    const pkState = prepareMlDsa44PkState(restored.publicKey, restored.seed);
    zeroizeBytes(restored.secretKey);
    zeroizeBytes(restored.seed);

    console.log(
      JSON.stringify(
        {
          ok: true,
          backupVerified: true,
          fingerprint: restored.fingerprint,
          pkStateSha256: pkState.commitment,
          kdf: envelope.kdf.algorithm,
          cipher: envelope.cipher.algorithm,
        },
        null,
        2
      )
    );
    return;
  }

  if (cmd === "telemetry" || cmd === "status") {
    const rpc = opts.rpc || SOLANA_MAINNET_CLUSTER.rpcUrl;
    const telemetry = await fetchLiveSolanaKaminoTelemetry(rpc);
    console.log(
      JSON.stringify(
        {
          ok: true,
          cluster: telemetry.clusterName,
          slot: telemetry.slot,
          usdcMint: SOLANA_MAINNET_EXTERNAL.usdc.mint,
          kaminoReserve: telemetry.reserveAddress,
          totalSuppliedUsdc: telemetry.totalAssetsFormatted,
          instantLiquidityUsdc: telemetry.instantLiquidityFormatted,
          supplyApyPercent: telemetry.netApyPercent,
          fetchedAt: telemetry.fetchedAt,
        },
        null,
        2
      )
    );
    return;
  }

  if (cmd === "sign-exit" || cmd === "withdraw") {
    const backupPath = path.resolve(opts.backup || "./grifum-vault-backup.json");
    const passphrase = opts.passphrase || "";
    const vaultPda = normalizeSolanaPubkey("vault", opts.vault || SOLANA_MAINNET_PROGRAMS.grifumVaultProgram);
    const recipient = normalizeSolanaPubkey("recipient", opts.recipient || "");
    const amountRaw = parseUnits(opts.amount || "0", 6);
    const nonce = BigInt(opts.nonce || "1");
    const minOut = opts.minOutput ? parseUnits(opts.minOutput, 6) : (amountRaw * 995n) / 1000n;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

    const envelope = JSON.parse(fs.readFileSync(backupPath, "utf8")) as EncryptedRecoveryBackupV1;
    const restored = await restoreEncryptedBackup(envelope, passphrase);

    const signed = signVaultAuthorization(
      {
        clusterId: 101,
        vaultPda,
        action: GrifumAuthAction.WITHDRAW_ASSETS,
        strategyReserve: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address,
        protocolFeeBps: SOLANA_MAINNET_PROGRAMS.feeBps,
        targetPubkey: SOLANA_MAINNET_EXTERNAL.usdc.mint,
        primaryAmount: amountRaw,
        recipient,
        minOutput: minOut,
        nonce,
        deadline,
      },
      restored.secretKey
    );

    const valid = verifyPqSignature(signed.signature, signed.message, restored.publicKey);
    const decoded = decodeCanonicalAuthorization(signed.message);
    const mtuChunks = splitMlDsaSignatureIntoMtuChunks(signed.signature);

    zeroizeBytes(restored.secretKey);
    zeroizeBytes(restored.seed);

    console.log(
      JSON.stringify(
        {
          ok: valid,
          clusterId: Number(decoded.clusterId),
          vaultPda: decoded.vaultPda,
          recipient: decoded.recipient,
          requestedUsdc: formatUnits(decoded.primaryAmount, 6),
          minOutputUsdc: formatUnits(decoded.minOutput, 6),
          nonce: decoded.nonce.toString(),
          signatureBytes: signed.signature.length,
          mtuPacketChunks: mtuChunks.map((c) => ({ offset: c.offset, bytes: c.chunk.length })),
          payloadHex: signed.messageHex,
          signatureHex: signed.signatureHex,
        },
        null,
        2
      )
    );
    return;
  }

  console.log(
    [
      "Grifum Standalone Solana Recovery CLI",
      "",
      "Commands:",
      "  pnpm cli keygen out=./vault-backup.json passphrase=your-strong-passphrase",
      "  pnpm cli verify-backup backup=./vault-backup.json passphrase=your-strong-passphrase",
      "  pnpm cli status",
      "  pnpm cli sign-exit vault=<VaultPDA> amount=1000 recipient=<SolanaWallet> backup=./vault-backup.json passphrase=your-strong-passphrase",
    ].join("\n")
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
