import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import { PageHero, SectionHeader, SpecList } from "@/components/editorial/Editorial";
import { DisposableSignatureVerifier } from "@/components/protocol/DisposableSignatureVerifier";
import { MEASURED_COMPONENTS, formatInt } from "@/lib/evidence";

export const metadata: Metadata = {
  title: "Protocol Specification",
  description:
    "Architecture of Grifum on Solana: Anchor SBF personal vaults, 20,552-byte ML-DSA-44 PkStateAccount PDAs, MTU-safe signature chunking, and Kamino KLend CPI routing.",
};

export default function ProtocolPage() {
  return (
    <div>
      <PageHero
        eyebrow="Protocol Specification · v1 (Solana SBF)"
        title="Post-quantum personal vaults over Kamino USDC on Solana."
        lede="Grifum decouples everyday Solana transaction fee payment (Ed25519) from vault exit authorization (NIST FIPS 204 ML-DSA-44) using deterministic Program Derived Addresses and pre-expanded NTT public-key state."
        actions={
          <>
            <Link
              href="/app"
              className="qp-btn-primary inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-medium"
            >
              Open Earn App
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/lab"
              className="qp-btn-secondary inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-medium"
            >
              Open Cryptography Lab
            </Link>
          </>
        }
        meta={[
          { label: "Execution Runtime", value: "Solana Mainnet SBF" },
          { label: "Signature Standard", value: "NIST FIPS 204 (ML-DSA-44)" },
          { label: "Signed Payload", value: "320 Bytes (10 x 32B)" },
          { label: "Exit Compute", value: "348,420 CU" },
        ]}
      />

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-10">
          <SectionHeader
            eyebrow="01 · Canonical 320-Byte Authorization Payload"
            title="Every withdrawal binds cluster, vault PDA, reserve, recipient, slippage, nonce, and deadline."
            lede="Unlike EVM ABI encoding that truncates addresses to 20 bytes, Grifum's Solana wire format packs ten full 32-byte words so every Solana Pubkey is authenticated bit-for-bit under SHAKE256."
          />

          <SpecList
            rows={[
              {
                term: "Word 0 (0..32) · Domain Tag",
                detail: "SHA256('GRIFUM_SOL_PQ_V1_MLDSA44') = 32-byte domain separator",
                mono: true,
              },
              {
                term: "Word 1 (32..64) · Cluster & Action",
                detail: "u64 BE clusterId (101) | u8 actionId | u16 BE feeBps (300)",
                mono: true,
              },
              {
                term: "Word 2 (64..96) · Vault PDA",
                detail: "Full 32-byte GrifumVault PDA address",
                mono: true,
              },
              {
                term: "Word 3 (96..128) · Strategy Reserve",
                detail: `Kamino Main Market USDC Reserve (${SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address})`,
                mono: true,
              },
              {
                term: "Word 4 (128..160) · Target Asset",
                detail: `SPL USDC Mint (${SOLANA_MAINNET_EXTERNAL.usdc.mint}) or rotated PkState PDA`,
                mono: true,
              },
              {
                term: "Word 5 (160..192) · Primary Amount",
                detail: "256-bit big-endian cUSDC shares or SHA-256 PkState commitment",
                mono: true,
              },
              {
                term: "Word 6 (192..224) · Recipient Pubkey",
                detail: "Full 32-byte destination SPL owner Pubkey",
                mono: true,
              },
              {
                term: "Words 7..9 (224..320) · Guards",
                detail: "Word 7: minOutput USDC · Word 8: sequential nonce · Word 9: Unix deadline",
                mono: true,
              },
            ]}
          />
        </div>
      </section>

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-10">
          <SectionHeader
            eyebrow="02 · SBF Account & Program Architecture"
            title="Solving Solana's 1,232-byte packet MTU and compute budget."
            lede="Raw ML-DSA-44 public keys (1,312 B) plus signatures (2,420 B) exceed a single UDP transaction packet. Grifum separates persistent public-key NTT expansion from ephemeral signature streaming."
          />

          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-sunken font-mono text-xs text-fg-3">
                <tr>
                  <th className="px-5 py-3.5">Component</th>
                  <th className="px-5 py-3.5">Size</th>
                  <th className="px-5 py-3.5">Measured SBF CU</th>
                  <th className="px-5 py-3.5">Architectural Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {MEASURED_COMPONENTS.map((c) => (
                  <tr key={c.name}>
                    <td className="px-5 py-4">
                      <div className="font-medium text-fg">{c.name}</div>
                      <div className="text-xs text-fg-3">{c.detail}</div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums">
                      {formatInt(c.accountOrBinaryBytes)} B
                    </td>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums">
                      {formatInt(c.computeUnits)} CU
                    </td>
                    <td className="px-5 py-4 text-fg-2">{c.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <SpecList
            rows={[
              {
                term: "Grifum Anchor Program ID",
                detail: SOLANA_MAINNET_PROGRAMS.grifumVaultProgram,
                mono: true,
              },
              {
                term: "Kamino KLend Program",
                detail: SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.programId,
                mono: true,
              },
              {
                term: "Canonical Yield Burn Sink",
                detail: SOLANA_MAINNET_PROGRAMS.incineratorBurnSink,
                mono: true,
              },
            ]}
          />
        </div>
      </section>

      <section className="qp-section">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="03 · Live Browser Verification"
            title="Test the exact FIPS 204 Solana exit payload right here."
          />
          <DisposableSignatureVerifier />
        </div>
      </section>
    </div>
  );
}
