import type { Metadata } from "next";
import { EditorialLink, PageHero, SectionHeader, SpecList } from "@/components/editorial/Editorial";

export const metadata: Metadata = {
  title: "Changelog",
  description:
    "Public release history, protocol architecture updates, and GitHub release tags for Grifum on Solana Mainnet.",
};

const RELEASES = [
  {
    version: "v0.2.2",
    date: "2026-12-21",
    title: "Read-Only Solana Position Scanner, 1,232-Byte MTU Signature Streamer & Redeem Preflight",
    tagUrl: "https://github.com/Grifum/grifum/releases/tag/v0.2.2",
    highlights: [
      "Added read-only Solana Mainnet wallet and position scanner (SolanaRpcClient.inspectWalletPosition) on /transparency to query SOL, SPL USDC, Kamino cUSDC shares, and $GRIFU balances for any Base58 address without connecting a wallet.",
      "Added interactive Solana 1,232-byte UDP MTU signature streamer (chunkMlDsa44SignatureForSolanaMtu) in @grifum/crypto and on /lab, slicing live 2,420-byte FIPS 204 ML-DSA-44 proofs into 820 B + 820 B + 780 B SigVerifyBuffer packets.",
      "Added live Solana Mainnet RedeemReserveCollateral preflight simulation (simulateDirectUsdcWithdraw) on /app/withdraw.",
    ],
  },
  {
    version: "v0.2.1",
    date: "2026-12-21",
    title: "Mainnet KLend Preflight Simulator, Universal Wallet Adapter & Direct Vault Redemption",
    tagUrl: "https://github.com/Grifum/grifum/releases/tag/v0.2.1",
    highlights: [
      "Added live Solana Mainnet transaction preflight simulation (SolanaRpcClient.simulateLegacyTransaction) in @grifum/sdk and on /app/deposit, reporting real validator compute units, Scope Oracle USDC price, and CPI execution stages before wallet signing.",
      "Added zero-dependency LegacyWalletTransactionAdapter (createLegacyWalletTransactionAdapter) for seamless transaction signing across Solflare, Backpack, OKX, Coinbase, and Phantom extensions.",
      "Connected Personal ML-DSA-44 Vault exit flow (signAndWithdrawVaultUsdc) directly to onchain Kamino cUSDC redemption once the 2,420-byte FIPS 204 authorization signature verifies.",
    ],
  },
  {
    version: "v0.2.0",
    date: "2026-12-20",
    title: "Solana SBF ML-DSA-44 Vaults, Kamino Main Market Routing & Public Open-Source Release",
    tagUrl: "https://github.com/Grifum/grifum/releases/tag/v0.2.0",
    highlights: [
      "Published the open-source Grifum monorepo at github.com/Grifum/grifum under the MIT License.",
      "Implemented Anchor 0.31 SBF personal vault program (programs/grifum-vault) with 20,552-byte zero-copy PkStateAccount PDAs, 5,120 u32 little-endian NTT coefficient bounds (< q = 8,380,417), and SHA-256 public-key commitments.",
      "Added MTU-safe SigVerifyBuffer PDA streaming 2,420-byte NIST FIPS 204 ML-DSA-44 signatures across three 820-byte chunks within Solana 1,232-byte UDP packet limits.",
      "Integrated Kamino Main Market (KLend) SPL USDC supply and withdrawal instruction builders, ceiling principal protection (0 bps principal fee), loss carryforward, and 300 bps net realized-yield burn to Solana canonical incinerator.",
      "Shipped @grifum/crypto, @grifum/sdk, standalone unhosted recovery CLI, Next.js 15 web app, and public OpenAPI 3.1 edge telemetry.",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <div>
      <PageHero
        eyebrow="Release History &amp; Engineering Notes"
        title="Grifum Changelog"
        lede="Chronological record of Grifum smart-contract releases, post-quantum cryptographic tooling, SDK updates, and web client deployments."
        actions={
          <>
            <EditorialLink href="https://github.com/Grifum/grifum" external>
              GitHub Repository (Grifum/grifum)
            </EditorialLink>
            <EditorialLink href="/feed.xml" external>
              Atom Feed (/feed.xml)
            </EditorialLink>
          </>
        }
        meta={[
          { label: "Latest Tag", value: "v0.2.2" },
          { label: "Repository", value: "Grifum/grifum" },
          { label: "Syndication", value: "Atom 1.0 (/feed.xml)" },
          { label: "License", value: "MIT" },
        ]}
      />

      {RELEASES.map((rel) => (
        <section key={rel.version} className="qp-section border-b border-line">
          <div className="qp-container space-y-8">
            <SectionHeader
              eyebrow={`${rel.version} · ${rel.date}`}
              title={rel.title}
              lede={
                <EditorialLink href={rel.tagUrl} external>
                  View release {rel.version} on GitHub
                </EditorialLink>
              }
            />

            <SpecList
              rows={rel.highlights.map((item, idx) => ({
                term: `${rel.version} · 0${idx + 1}`,
                detail: item,
              }))}
            />
          </div>
        </section>
      ))}
    </div>
  );
}
