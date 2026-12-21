import type { Metadata } from "next";
import { PageHero } from "@/components/editorial/Editorial";

export const metadata: Metadata = {
  title: "Risk Disclosures",
  description:
    "Material risks of supplying USDC on Solana, Kamino Main Market utilization, post-quantum key loss, and smart-contract execution.",
};

export default function RisksPage() {
  return (
    <div>
      <PageHero
        eyebrow="Material Risk Disclosures"
        title="Understand every risk before supplying capital."
        lede="Grifum is non-custodial open-source software interacting with permissionless Solana programs. No yield is guaranteed and principal loss is possible."
      />

      <section className="qp-section">
        <div className="qp-container max-w-4xl space-y-8 text-[15.5px] leading-relaxed text-fg-2">
          <div className="qp-card p-7 space-y-3">
            <h2 className="text-lg font-medium text-fg">1. Irreversible Post-Quantum Key Loss</h2>
            <p>
              Personal GrifumVault PDAs have zero admin override, governance recovery, or Ed25519
              fallback. If you lose both your Argon2id + AES-256-GCM encrypted backup file and its
              passphrase, assets inside that personal vault are permanently unrecoverable.
            </p>
          </div>

          <div className="qp-card p-7 space-y-3">
            <h2 className="text-lg font-medium text-fg">2. Kamino Lending &amp; Utilization Risk</h2>
            <p>
              Supplied USDC is routed into the Kamino Main Market USDC reserve on Solana. Yield is
              variable and fluctuates block by block with borrower utilization. If reserve
              utilization reaches 100%, withdrawals remain queued until borrowers repay or new
              liquidity enters the reserve. Oracle failures or undercollateralized liquidations in
              Kamino can impair cUSDC value.
            </p>
          </div>

          <div className="qp-card p-7 space-y-3">
            <h2 className="text-lg font-medium text-fg">3. Stablecoin &amp; Solana Runtime Risk</h2>
            <p>
              SPL USDC on Solana is issued and governed by Circle. Regulatory freezes, depegs, or
              Solana cluster halts affect all protocols holding SPL USDC. Smart-contract bugs in
              Anchor SBF programs or client software may result in partial or total loss of funds.
            </p>
          </div>

          <div className="qp-card p-7 space-y-3">
            <h2 className="text-lg font-medium text-fg">4. $GRIFU Token Volatility</h2>
            <p>
              The $GRIFU ecosystem token is distinct from USDC deposits inside Kamino or personal
              vaults. $GRIFU carries high market volatility, does not represent equity, debt, or a
              claim on company revenue, and should never be purchased with expectation of guaranteed
              profit.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
