"use client";

import React, { useState } from "react";
import { bytesToHex } from "@grifum/config";
import {
  SOLANA_UDP_MTU_BYTES,
  chunkMlDsa44SignatureForSolanaMtu,
  createDeviceTransferEnvelope,
  generateDeviceTransferKemKeyPair,
  generatePqKeyPair,
  openDeviceTransferEnvelope,
  prepareMlDsa44PkState,
  reassembleMlDsa44SignatureFromChunks,
  signPqMessage,
  verifyPqSignature,
  type SolanaMtuSignatureChunk,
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

  const [mtuReport, setMtuReport] = useState<{
    chunks: SolanaMtuSignatureChunk[];
    reassembledVerified: boolean;
    totalSigBytes: number;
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

  const runMtuStreamer = () => {
    const kp = generatePqKeyPair("ML-DSA-44");
    const payload = new Uint8Array(320);
    payload.set(new TextEncoder().encode("GRIFUM_SOLANA_MTU_STREAM_TEST_V1"));
    const sig = signPqMessage(payload, kp.secretKey, "ML-DSA-44");
    const chunks = chunkMlDsa44SignatureForSolanaMtu(sig);
    const reassembled = reassembleMlDsa44SignatureFromChunks(chunks);
    const verified = verifyPqSignature(reassembled, payload, kp.publicKey, "ML-DSA-44");
    setMtuReport({
      chunks,
      reassembledVerified: verified,
      totalSigBytes: sig.length,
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

      <section className="qp-section border-b border-line">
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

      <section className="qp-section">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="03 · Solana 1,232-Byte MTU Signature Streamer"
            title="Streaming 2,420-byte ML-DSA-44 proofs across three UDP packets."
            lede="Solana transactions are capped at 1,232 bytes over UDP. Grifum slices each 2,420-byte FIPS 204 signature into three MTU-safe write_sig_chunk packets (820 B + 820 B + 780 B), verifies Algorithm 7 in SigVerifyBuffer PDA, and refunds rent upon exit."
          />

          <div className="qp-panel p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="qp-eyebrow">SigVerifyBuffer PDA · Max Packet {SOLANA_UDP_MTU_BYTES} B</div>
                <h3 className="text-lg font-medium text-fg">
                  Slice, stream, and reassemble a live 2,420-byte signature
                </h3>
              </div>
              <GlassButton variant="primary" onClick={runMtuStreamer}>
                Stream 2,420 B Signature
              </GlassButton>
            </div>

            {mtuReport ? (
              <div className="border-t border-line pt-5 space-y-4">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                  <GlassBadge tone={mtuReport.reassembledVerified ? "mainnet" : "amber"}>
                    {mtuReport.reassembledVerified
                      ? "Reassembled 2,420 B FIPS 204 Signature Verified OK"
                      : "Verification Failed"}
                  </GlassBadge>
                  <GlassBadge tone="neutral">
                    Total Signature: {mtuReport.totalSigBytes.toLocaleString()} B
                  </GlassBadge>
                  <GlassBadge tone="verified">
                    Solana UDP Ceiling: {SOLANA_UDP_MTU_BYTES.toLocaleString()} B
                  </GlassBadge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {mtuReport.chunks.map((c) => (
                    <div key={c.index} className="qp-card p-4 space-y-2 text-xs font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-fg font-medium">Chunk 0{c.index + 1}</span>
                        <span className="text-ok">{c.length} B payload</span>
                      </div>
                      <div className="text-fg-2">
                        Byte range: [{c.offset}..{c.offset + c.length}]
                      </div>
                      <div className="text-fg-2">
                        UDP packet: {c.estimatedPacketBytes} / {SOLANA_UDP_MTU_BYTES} B ({c.mtuUtilizationPercent}%)
                      </div>
                      <div className="text-fg-3 truncate">
                        SHA-256: {c.chunkSha256Hex.slice(0, 22)}...
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
