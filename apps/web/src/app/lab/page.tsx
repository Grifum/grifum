"use client";

import React, { useState } from "react";
import { bytesToHex } from "@grifum/config";
import {
  createDeviceTransferEnvelope,
  generateDeviceTransferKemKeyPair,
  generatePqKeyPair,
  openDeviceTransferEnvelope,
  prepareMlDsa44PkState,
} from "@grifum/crypto";
import { GlassBadge, GlassButton } from "@grifum/ui";
import { PageHero, SectionHeader } from "@/components/editorial/Editorial";
import { DisposableSignatureVerifier } from "@/components/protocol/DisposableSignatureVerifier";

export default function LabPage() {
  const [kemReport, setKemReport] = useState<{
    kemPublicKeyBytes: number;
    ciphertextBytes: number;
    fingerprint: string;
    matched: boolean;
  } | null>(null);

  const runKemBench = () => {
    const signingKp = generatePqKeyPair("ML-DSA-44");
    const pkState = prepareMlDsa44PkState(signingKp.publicKey, signingKp.seed);
    const receiverKem = generateDeviceTransferKemKeyPair();
    const env = createDeviceTransferEnvelope(signingKp, receiverKem.publicKey);
    const opened = openDeviceTransferEnvelope(env, receiverKem);
    const openedState = prepareMlDsa44PkState(opened.publicKey, opened.seed);
    setKemReport({
      kemPublicKeyBytes: receiverKem.publicKey.length,
      ciphertextBytes: (env.kemCipherTextHex.length - 2) / 2,
      fingerprint: bytesToHex(pkState.bytes.slice(0, 8)),
      matched: pkState.commitment === openedState.commitment,
    });
  };

  return (
    <div>
      <PageHero
        eyebrow="Interactive Post-Quantum Cryptography Lab"
        title="Inspect FIPS 204 &amp; FIPS 203 primitives directly in your browser."
        lede="Generate disposable ML-DSA-44 vault keys, inspect 20,552-byte Solana PkStateAccount NTT packings, test 1-bit payload tampering, and run ML-KEM-768 device-transfer encapsulation locally."
        meta={[
          { label: "Signing Standard", value: "NIST FIPS 204 (ML-DSA-44)" },
          { label: "Transfer KEM", value: "NIST FIPS 203 (ML-KEM-768)" },
          { label: "Lattice Ring", value: "Z_q[X]/(X^256 + 1)" },
          { label: "Prime Modulus q", value: "8,380,417" },
        ]}
      />

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="01 · ML-DSA-44 Solana Exit Vector"
            title="320-byte PDA authorization signing &amp; tamper check."
          />
          <DisposableSignatureVerifier />
        </div>
      </section>

      <section className="qp-section">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="02 · ML-KEM-768 Encrypted Device Migration"
            title="Quantum-resistant key transport between desktop and air-gapped CLI."
            lede="When migrating a vault key to a second workstation without exposing raw seed bytes, Grifum encapsulates an ephemeral shared secret under ML-KEM-768 and seals the keypair with HKDF-SHA256 + AES-256-GCM."
          />

          <div className="qp-panel p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="qp-eyebrow">NIST FIPS 203 · ML-KEM-768</div>
                <h3 className="text-lg font-medium text-fg">
                  Simulate browser-to-CLI key encapsulation
                </h3>
              </div>
              <GlassButton variant="primary" onClick={runKemBench}>
                Run ML-KEM-768 Roundtrip
              </GlassButton>
            </div>

            {kemReport ? (
              <div className="border-t border-line pt-4 flex flex-wrap items-center gap-3 text-xs font-mono">
                <GlassBadge tone={kemReport.matched ? "mainnet" : "amber"}>
                  {kemReport.matched
                    ? "Decapsulated PkState SHA-256 Commitment Matched"
                    : "Mismatch"}
                </GlassBadge>
                <GlassBadge tone="neutral">
                  Encapsulation Key: {kemReport.kemPublicKeyBytes.toLocaleString()} B
                </GlassBadge>
                <GlassBadge tone="neutral">
                  KEM Ciphertext: {kemReport.ciphertextBytes.toLocaleString()} B
                </GlassBadge>
                <GlassBadge tone="verified">Header Magic: {kemReport.fingerprint}</GlassBadge>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
