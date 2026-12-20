"use client";

import React, { useState } from "react";
import { CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";
import { bytesToHex, SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import {
  GrifumAuthAction,
  generatePqKeyPair,
  prepareMlDsa44PkState,
  signVaultAuthorization,
  verifyPqSignature,
} from "@grifum/crypto";
import { deriveGrifumVaultPda, derivePkStatePda } from "@grifum/sdk";
import { GlassBadge, GlassButton } from "@grifum/ui";

interface DisposableVector {
  vaultPda: string;
  pkStatePda: string;
  pkStateBytes: number;
  pkCommitment: string;
  payloadHex: string;
  signaturePreviewHex: string;
  signatureBytes: number;
  verifiedValid: boolean;
  verifiedTamperedRejected: boolean;
  durationMs: number;
}

export function DisposableSignatureVerifier() {
  const [vector, setVector] = useState<DisposableVector | null>(null);
  const [running, setRunning] = useState(false);

  const runLiveTest = () => {
    setRunning(true);
    const t0 = performance.now();
    const kp = generatePqKeyPair("ML-DSA-44");
    const pkState = prepareMlDsa44PkState(kp.publicKey, kp.seed);
    const authority = SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.authority;
    const seedFp = kp.publicKey.slice(0, 32);
    const pkPda = derivePkStatePda(authority, seedFp);
    const vaultPda = deriveGrifumVaultPda(seedFp, pkPda.address);

    const signed = signVaultAuthorization(
      {
        clusterId: 101,
        vaultPda: vaultPda.address,
        action: GrifumAuthAction.WITHDRAW_ASSETS,
        strategyReserve: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address,
        protocolFeeBps: SOLANA_MAINNET_PROGRAMS.feeBps,
        targetPubkey: SOLANA_MAINNET_EXTERNAL.usdc.mint,
        primaryAmount: 25_000_000_000n,
        recipient: authority,
        minOutput: 24_950_000_000n,
        nonce: 0n,
        deadline: BigInt(Math.floor(Date.now() / 1000) + 1800),
      },
      kp.secretKey
    );

    const ok = verifyPqSignature(signed.signature, signed.message, kp.publicKey);
    const tampered = new Uint8Array(signed.message);
    tampered[319] = (tampered[319] ?? 0) ^ 0x01;
    const tamperedVerified = verifyPqSignature(signed.signature, tampered, kp.publicKey);
    const dt = Math.max(1, Math.round(performance.now() - t0));

    setVector({
      vaultPda: vaultPda.address,
      pkStatePda: pkPda.address,
      pkStateBytes: pkState.bytes.length,
      pkCommitment: pkState.commitment,
      payloadHex: bytesToHex(signed.message),
      signaturePreviewHex: `${bytesToHex(signed.signature.slice(0, 32))}...`,
      signatureBytes: signed.signature.length,
      verifiedValid: ok,
      verifiedTamperedRejected: !tamperedVerified,
      durationMs: dt,
    });
    setRunning(false);
  };

  return (
    <div className="qp-panel p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="qp-eyebrow">Interactive FIPS 204 Test Vector</div>
          <h3 className="text-lg font-medium text-fg">
            Generate &amp; verify a disposable Solana ML-DSA-44 vault exit in your browser
          </h3>
        </div>
        <GlassButton
          variant="primary"
          size="md"
          disabled={running}
          onClick={runLiveTest}
        >
          <RefreshCw className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
          {vector ? "Generate Fresh Test Vector" : "Run ML-DSA-44 Verification"}
        </GlassButton>
      </div>

      {vector ? (
        <div className="space-y-4 border-t border-line pt-5">
          <div className="flex flex-wrap items-center gap-2">
            <GlassBadge tone={vector.verifiedValid ? "mainnet" : "amber"}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Valid Signature Accepted ({vector.signatureBytes.toLocaleString()} B)
            </GlassBadge>
            <GlassBadge tone={vector.verifiedTamperedRejected ? "verified" : "amber"}>
              <ShieldAlert className="h-3.5 w-3.5" />
              1-Bit Payload Tamper Rejected
            </GlassBadge>
            <GlassBadge tone="neutral">{vector.durationMs} ms in browser</GlassBadge>
          </div>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs font-mono">
            <div className="rounded-lg border border-line bg-sunken p-3 space-y-1">
              <dt className="text-fg-3">Derived GrifumVault PDA</dt>
              <dd className="text-fg break-all">{vector.vaultPda}</dd>
            </div>
            <div className="rounded-lg border border-line bg-sunken p-3 space-y-1">
              <dt className="text-fg-3">
                Derived PkStateAccount PDA ({vector.pkStateBytes.toLocaleString()} B)
              </dt>
              <dd className="text-fg break-all">{vector.pkStatePda}</dd>
            </div>
            <div className="rounded-lg border border-line bg-sunken p-3 space-y-1 sm:col-span-2">
              <dt className="text-fg-3">SHA-256 PkState Commitment</dt>
              <dd className="text-fg break-all">{vector.pkCommitment}</dd>
            </div>
            <div className="rounded-lg border border-line bg-sunken p-3 space-y-1 sm:col-span-2">
              <dt className="text-fg-3">320-Byte Solana Vault Authorization Payload</dt>
              <dd className="text-fg break-all">{vector.payloadHex}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="text-sm text-fg-2">
          Runs pure WebCrypto CSPRNG +{" "}
          <code className="qp-code">@noble/post-quantum</code> ML-DSA-44 key generation, packs the{" "}
          <code className="qp-code">20,552 B</code> Solana{" "}
          <code className="qp-code">PkStateAccount</code> NTT representation, derives real off-curve
          Solana PDAs, signs a 320-byte exit message, and verifies both acceptance and 1-bit tamper
          rejection locally.
        </p>
      )}
    </div>
  );
}
