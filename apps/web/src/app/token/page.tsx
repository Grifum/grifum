import type { Metadata } from "next";
import Link from "next/link";
import { SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import { PageHero, SectionHeader, SpecList } from "@/components/editorial/Editorial";
import { TokenContractBox } from "@/components/token/TokenContractBox";
import { TOKEN_TICKER } from "@/lib/token";

export const metadata: Metadata = {
  title: `${TOKEN_TICKER} Ecosystem Token`,
  description:
    "Architecture and role of the $GRIFU Solana SPL ecosystem token: realized-yield fee burn mechanics, non-custodial vault separation, and official contract verification.",
};

export default function TokenPage() {
  return (
    <div>
      <PageHero
        eyebrow={`${TOKEN_TICKER} · Solana SPL Ecosystem Token`}
        title={`Protocol alignment around post-quantum Solana custody.`}
        lede={`${TOKEN_TICKER} is the native Solana SPL ecosystem asset of Grifum. Personal USDC vaults never require ${TOKEN_TICKER} to exit, and user principal is never exposed to token volatility.`}
        meta={[
          { label: "Ticker", value: TOKEN_TICKER },
          { label: "Network", value: "Solana Mainnet (SPL)" },
          { label: "Principal Fee", value: "0.00% (0 bps)" },
          { label: "Net Yield Burn", value: "3.00% (300 bps)" },
        ]}
      />

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="01 · Canonical Mint Verification"
            title="Official Solana SPL mint address."
            lede="Always verify the exact SPL mint address published below before interacting with any Solana DEX or launchpad pool."
          />

          <TokenContractBox slot="token" tone="light" />
        </div>
      </section>

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-10">
          <SectionHeader
            eyebrow="02 · Deterministic Realized-Yield Accounting"
            title="Zero principal fee, high-water cost basis, and loss carryforward."
            lede="Grifum's Anchor program tracks exact USDC cost basis across partial deposits and withdrawals. Fees apply strictly to net positive realized yield."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="qp-card p-6 space-y-2.5">
              <div className="qp-eyebrow">1 · Ceiling Principal Guard</div>
              <h3 className="text-lg font-medium text-fg">Pro-rata cost basis</h3>
              <p className="text-sm text-fg-2">
                When burning <code className="qp-code">s</code> shares out of{" "}
                <code className="qp-code">S</code>, principal basis is computed via ceiling division{" "}
                <code className="qp-code">ceil(C * s / S)</code> so rounding always favors the user.
              </p>
            </div>
            <div className="qp-card p-6 space-y-2.5">
              <div className="qp-eyebrow">2 · Loss Carryforward</div>
              <h3 className="text-lg font-medium text-fg">No fee until prior loss recovers</h3>
              <p className="text-sm text-fg-2">
                If an underlying reserve shortfall ever causes a redemption below basis, the deficit
                records in <code className="qp-code">loss_carryforward_assets</code> and offsets
                future gains 1:1 before any fee applies.
              </p>
            </div>
            <div className="qp-card p-6 space-y-2.5">
              <div className="qp-eyebrow">3 · Onchain Burn Sink</div>
              <h3 className="text-lg font-medium text-fg">300 bps deterministic sink</h3>
              <p className="text-sm text-fg-2">
                3.00% of net positive realized vault yield routes directly to Solana&apos;s canonical{" "}
                <code className="qp-code">1nc1nerator</code> burn address with zero discretionary
                multisig custody.
              </p>
            </div>
          </div>

          <SpecList
            rows={[
              {
                term: "Token Ticker",
                detail: TOKEN_TICKER,
                mono: true,
              },
              {
                term: "Direct Kamino Supply Mode Fee",
                detail: "0 bps (0.00%)",
                mono: true,
              },
              {
                term: "Personal GrifumVault Principal Fee",
                detail: "0 bps (0.00%)",
                mono: true,
              },
              {
                term: "Personal GrifumVault Net Yield Burn",
                detail: `${SOLANA_MAINNET_PROGRAMS.feeBps} bps (3.00%) -> ${SOLANA_MAINNET_PROGRAMS.incineratorBurnSink}`,
                mono: true,
              },
              {
                term: "Exit Independence Invariant",
                detail: `Withdrawing USDC from a personal GrifumVault never requires holding ${TOKEN_TICKER}.`,
              },
            ]}
          />

          <div className="pt-2">
            <Link
              href="/risks"
              className="qp-btn-secondary inline-flex h-10 items-center rounded-lg px-4 text-xs font-medium"
            >
              Read Token &amp; Protocol Risk Disclosures
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
