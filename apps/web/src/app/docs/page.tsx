import type { Metadata } from "next";
import { SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import { PageHero, SectionHeader, SpecList } from "@/components/editorial/Editorial";
import { TokenContractBox } from "@/components/token/TokenContractBox";

export const metadata: Metadata = {
  title: "Documentation & Recovery CLI",
  description:
    "Developer documentation, Solana Anchor SBF architecture, and standalone offline recovery CLI commands for Grifum.",
};

export default function DocsPage() {
  return (
    <div>
      <PageHero
        eyebrow="Developer &amp; Unhosted Recovery Documentation"
        title="Operate and exit your Solana vault without our web frontend."
        lede="Grifum ships an MIT-licensed TypeScript SDK, pure FIPS 204 cryptography package, and standalone Node CLI so any user can verify backups, inspect Kamino reserves, and sign ML-DSA-44 withdrawals directly against Solana Mainnet RPC."
        meta={[
          { label: "Workspace Packages", value: "@grifum/{config,crypto,sdk,ui}" },
          { label: "Solana Program", value: "Anchor 0.31 (SBF)" },
          { label: "License", value: "MIT Open Source" },
          { label: "Cluster", value: "Solana Mainnet (101)" },
        ]}
      />

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="01 · Standalone Recovery CLI"
            title="Four commands for unhosted keygen, backup checks, telemetry, and exit signing."
            lede="Clone github.com/Grifum/grifum and run the recovery CLI locally against any Solana Mainnet RPC endpoint (Helius, Triton, QuickNode, or public mainnet-beta)."
          />

          <div className="qp-instrument p-6 sm:p-8 text-porcelain font-mono text-xs sm:text-[13px] space-y-5 overflow-x-auto">
            <div>
              <div className="text-silver mb-1.5"># 1. Generate an Argon2id + AES-256-GCM encrypted ML-DSA-44 backup</div>
              <pre className="text-porcelain">pnpm cli keygen out=./vault-backup.json passphrase=your-strong-passphrase</pre>
            </div>
            <div>
              <div className="text-silver mb-1.5"># 2. Verify backup decryption and print your 20,552 B PkState SHA-256 commitment</div>
              <pre className="text-porcelain">pnpm cli verify-backup file=./vault-backup.json passphrase=your-strong-passphrase</pre>
            </div>
            <div>
              <div className="text-silver mb-1.5"># 3. Query live Solana Mainnet slot and Kamino USDC reserve liquidity</div>
              <pre className="text-porcelain">pnpm cli status rpc=https://api.mainnet-beta.solana.com</pre>
            </div>
            <div>
              <div className="text-silver mb-1.5"># 4. Sign a 320-byte Solana vault exit payload + 3 MTU-safe signature chunks offline</div>
              <pre className="text-porcelain">pnpm cli sign-exit file=./vault-backup.json passphrase=your-strong-passphrase vault=YourVaultPda recipient=YourSolanaWallet shares=100000000 minOut=99500000 nonce=0 out=./exit-bundle.json</pre>
            </div>
          </div>
        </div>
      </section>

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="02 · Canonical Solana Addresses"
            title="Program IDs and SPL accounts."
          />

          <SpecList
            rows={[
              { term: "Grifum Anchor Program", detail: SOLANA_MAINNET_PROGRAMS.grifumVaultProgram, mono: true },
              { term: "SPL USDC Mint", detail: SOLANA_MAINNET_EXTERNAL.usdc.mint, mono: true },
              { term: "Kamino KLend Program", detail: SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.programId, mono: true },
              { term: "Kamino Main Market", detail: SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.market, mono: true },
              { term: "Kamino USDC Reserve", detail: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address, mono: true },
              { term: "Kamino cUSDC Collateral Mint", detail: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.collateralMint, mono: true },
              { term: "Solana Yield Burn Sink", detail: SOLANA_MAINNET_PROGRAMS.incineratorBurnSink, mono: true },
            ]}
          />
        </div>
      </section>

      <section className="qp-section">
        <div className="qp-container space-y-6">
          <SectionHeader
            eyebrow="03 · Ecosystem Token Reference"
            title="$GRIFU Solana mint verification."
          />
          <TokenContractBox slot="docs" tone="light" />
        </div>
      </section>
    </div>
  );
}
