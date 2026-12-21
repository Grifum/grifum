"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import { EditorialLink, SectionHeader } from "@/components/editorial/Editorial";
import { TokenContractBox } from "@/components/token/TokenContractBox";
import { useGrifumApp } from "@/context/GrifumAppContext";
import {
  MEASURED_OPERATIONS,
  MLDSA44_SIZES,
  SOLANA_MAX_TX_CU,
  formatInt,
} from "@/lib/evidence";
import { TOKEN_TICKER } from "@/lib/token";

function formatCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) {
    return "Live RPC";
  }
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

export default function HomePage() {
  const { liveTelemetry } = useGrifumApp();

  const apyFigure =
    liveTelemetry?.supplyApyPercent !== null && liveTelemetry?.supplyApyPercent !== undefined
      ? liveTelemetry.supplyApyPercent.toFixed(2)
      : "Live";
  const apyHasUnit = apyFigure !== "Live";

  const reserveLiquidity = formatCompactUsd(
    liveTelemetry?.totalMarketSupplyUsdc ?? liveTelemetry?.vaultAvailableLiquidityUsdc
  );

  return (
    <div>
      {/* 1 · Full-bleed Solana architectural hero */}
      <section className="qp-theme-dark relative isolate overflow-hidden bg-ink">
        <div className="absolute inset-0 -z-10">
          <img
            src="/images/hero-landscape.webp"
            srcSet="/images/hero-landscape-mobile.webp 750w, /images/hero-landscape-1440.webp 1440w, /images/hero-landscape.webp 1920w"
            sizes="100vw"
            alt=""
            width={1456}
            height={816}
            fetchPriority="high"
            decoding="async"
            className="qp-reveal h-full w-full object-cover object-[56%_center]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(94deg, rgba(8,10,13,0.94) 0%, rgba(8,10,13,0.82) 38%, rgba(8,10,13,0.34) 72%, rgba(8,10,13,0.62) 100%), linear-gradient(180deg, rgba(8,10,13,0.62) 0%, rgba(8,10,13,0) 24%, rgba(8,10,13,0.38) 76%, rgba(8,10,13,0.97) 100%)",
            }}
          />
        </div>

        <div className="qp-container flex min-h-[min(860px,92svh)] flex-col justify-end pt-32 pb-12 lg:pt-40 lg:pb-16">
          <div className="qp-rise max-w-[780px] space-y-6">
            <div className="font-mono text-[12.5px] text-silver">
              Solana Mainnet · SPL USDC · Kamino KLend · NIST FIPS 204
            </div>

            <h1 className="qp-display-xl text-porcelain">
              Earn on USDC on Solana.
              <br />
              <span className="hero-title-accent">Exit with post-quantum keys.</span>
            </h1>

            <p className="max-w-[580px] text-[18px] leading-[1.6] text-porcelain/82">
              Grifum supplies SPL USDC into the institutional Kamino Main Market on Solana while
              binding every personal vault withdrawal to an onchain{" "}
              <span className="text-porcelain">ML-DSA-44</span> lattice signature. Even if your
              Ed25519 wallet key is compromised, funds cannot exit without your local post-quantum
              secret key.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                href="/app"
                className="qp-btn-primary inline-flex h-12 items-center gap-2 rounded-[10px] px-6 text-[15px] font-medium"
              >
                Open Earn App
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/protocol"
                className="inline-flex h-12 items-center gap-2 rounded-[10px] border border-porcelain/28 bg-ink/40 px-5 text-[15px] font-medium text-porcelain backdrop-blur-sm transition-colors hover:border-porcelain/55 hover:bg-ink/65"
              >
                Read the Specification
              </Link>
            </div>

            <TokenContractBox slot="hero" tone="dark" />
          </div>

          <dl className="mt-14 pt-7 border-t border-porcelain/14 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-10">
            <div>
              <dt className="font-mono text-xs text-silver">Kamino USDC Supply APY</dt>
              <dd className="mt-2 qp-figure text-porcelain">
                {apyFigure}
                {apyHasUnit ? <span className="qp-figure-unit">%</span> : null}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs text-silver">Main Market USDC Reserve</dt>
              <dd className="mt-2 qp-figure text-porcelain">{reserveLiquidity}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs text-silver">Exit Signature (FIPS 204)</dt>
              <dd className="mt-2 qp-figure text-porcelain">
                2,420<span className="qp-figure-unit">B</span>
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs text-silver">SBF Exit Verification</dt>
              <dd className="mt-2 qp-figure text-porcelain">
                348K<span className="qp-figure-unit">CU</span>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* 2 · Live Solana Mainnet Reserve Instrument */}
      <section className="qp-theme-light qp-section border-b border-line">
        <div className="qp-container space-y-12">
          <SectionHeader
            align="split"
            eyebrow="01 · Live Solana Yield Source"
            title="Real Kamino USDC lending yield, settled directly on Solana."
            lede="No synthetic wrapper, offchain custodian, or mercenary emissions. Supplied USDC earns organic borrower interest inside Kamino Main Market while accruing into liquid cUSDC collateral shares."
          />

          <div className="qp-panel overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 p-8 sm:p-10 border-b lg:border-b-0 lg:border-r border-line flex flex-col justify-between gap-8 bg-sunken/55">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 font-mono text-xs text-ok">
                    <span className="h-1.5 w-1.5 rounded-full bg-ok" />
                    Solana Mainnet · Slot{" "}
                    {liveTelemetry?.slot ? formatInt(liveTelemetry.slot) : "Live"}
                  </div>
                  <h3 className="text-2xl font-medium tracking-tight text-fg">
                    Kamino Main Market · USDC Reserve
                  </h3>
                  <p className="text-sm text-fg-2 leading-relaxed">
                    Direct SPL liquidity supply into Kamino Lending (<code className="qp-code">KLend</code>)
                    with zero Grifum deposit fee and instant onchain liquidity redemption whenever
                    reserve utilization permits.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="font-mono text-xs text-fg-3">Current variable supply rate</div>
                  <div className="text-5xl font-normal tracking-tight text-fg tabular-nums">
                    {apyHasUnit ? `${apyFigure}%` : "Live Variable APY"}
                  </div>
                  <p className="text-xs text-fg-3">
                    Read directly from Solana RPC and Kamino Main Market reserve state.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/app/deposit"
                    className="qp-btn-primary inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-medium"
                  >
                    Supply USDC
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href={`https://solscan.io/account/${SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="qp-btn-secondary inline-flex h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-medium"
                  >
                    Inspect Reserve on Solscan
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between gap-8">
                <dl className="divide-y divide-line">
                  {[
                    {
                      k: "Underlying Asset (SPL USDC)",
                      v: SOLANA_MAINNET_EXTERNAL.usdc.mint,
                    },
                    {
                      k: "Kamino Lending Program",
                      v: SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.programId,
                    },
                    {
                      k: "Kamino Main Market",
                      v: SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.market,
                    },
                    {
                      k: "Kamino USDC Reserve Account",
                      v: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address,
                    },
                    {
                      k: "USDC Reserve Liquidity Vault",
                      v: SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.liquiditySupplyVault,
                    },
                    {
                      k: "Protocol Yield Burn Sink",
                      v: `${SOLANA_MAINNET_PROGRAMS.incineratorBurnSink} (3.00% of net realized vault profit · 0% on principal)`,
                    },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline"
                    >
                      <dt className="sm:col-span-5 text-xs text-fg-3">{item.k}</dt>
                      <dd className="sm:col-span-7 font-mono text-xs text-fg break-all">
                        {item.v}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-line">
                  <EditorialLink href="/transparency">
                    Inspect live Solana RPC telemetry
                  </EditorialLink>
                  <EditorialLink href="/risks">Read full risk disclosures</EditorialLink>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 · Why Post-Quantum on Solana (Ed25519 vs ML-DSA-44) */}
      <section className="qp-theme-light qp-section border-b border-line">
        <div className="qp-container space-y-14">
          <SectionHeader
            align="split"
            eyebrow="02 · Security Separation on Solana"
            title="Why Ed25519 wallet keys are not enough for long-horizon treasury custody."
            lede="Every standard Solana account exposes its 32-byte Ed25519 public key right inside its Base58 address. Grifum isolates transaction fee payment from vault exit authority using Module-LWE lattice signatures."
          />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-line min-h-[380px]">
              <img
                src="/images/lattice-column.webp"
                srcSet="/images/lattice-column-1280.webp 1280w, /images/lattice-column.webp 1600w"
                sizes="(min-width: 1024px) 40vw, 100vw"
                alt="Architectural lattice column"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/92 via-ink/60 to-transparent p-6 text-porcelain">
                <div className="font-mono text-xs text-champagne">
                  NIST FIPS 204 · Module-LWE (k=4, l=4)
                </div>
                <p className="mt-1.5 text-sm text-porcelain/85">
                  Onchain SBF verification over ring R_q with modulus q = 8,380,417 and SHA-256
                  pinned PkStateAccount PDAs.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                {
                  step: "01 · Local CSPRNG Keygen",
                  title: "Generate ML-DSA-44 in your browser or CLI",
                  body: "A 1,312-byte public key and 2,560-byte secret key are generated locally via WebCrypto CSPRNG and sealed with Argon2id + AES-256-GCM before touching Solana.",
                },
                {
                  step: "02 · Pinned PkStateAccount PDA",
                  title: "20,552-byte zero-copy NTT state",
                  body: "Your expanded matrix AHat and vector t1Hat are uploaded once into an immutable Solana PDA verified against q = 8,380,417 and locked by SHA-256 commitment.",
                },
                {
                  step: "03 · MTU-Safe Signature Streaming",
                  title: "2,420-byte signature over 1,232-byte packets",
                  body: "Because Solana UDP packets cap at 1,232 bytes, Grifum streams your 2,420-byte ML-DSA-44 signature across three chunk instructions into an ephemeral SigVerifyBuffer PDA.",
                },
                {
                  step: "04 · SBF Lattice Exit & Rent Refund",
                  title: "348,420 CU onchain verification",
                  body: "The Anchor SBF program verifies FIPS 204 Algorithm 7 over all 10 canonical payload words, redeems cUSDC from Kamino, and refunds buffer rent to your relayer.",
                },
              ].map((card) => (
                <div key={card.step} className="qp-card p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="qp-eyebrow">{card.step}</div>
                    <h3 className="text-lg font-medium text-fg">{card.title}</h3>
                    <p className="text-sm text-fg-2 leading-relaxed">{card.body}</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-ok">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Non-upgradeable PDA invariant
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4 · Measured Solana SBF Compute Benchmarks */}
      <section className="qp-theme-dark qp-section border-b border-line">
        <div className="qp-container space-y-12">
          <SectionHeader
            align="split"
            eyebrow="03 · Solana SBF Compute Profile"
            title="Full FIPS 204 lattice verification inside a quarter of a Solana transaction."
            lede={`Solana grants ${formatInt(SOLANA_MAX_TX_CU)} compute units per transaction. Precomputing NTT domains in PkStateAccount brings full ML-DSA-44 exit verification plus Kamino CPI redemption down to 348,420 CU (24.9% of the per-tx budget).`}
          />

          <div className="qp-instrument p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-xs font-mono text-silver">
              <span>Instruction · Anchor SBF BPFv3</span>
              <span>Compute Units vs 1,400,000 CU Max</span>
            </div>

            <div className="space-y-5">
              {MEASURED_OPERATIONS.map((op) => {
                const pct = Math.max(2, Math.min(100, (op.cu / SOLANA_MAX_TX_CU) * 100));
                return (
                  <div key={op.call} className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="text-sm font-medium text-porcelain">{op.name}</span>
                        <span className="ml-2 font-mono text-xs text-spectral">{op.call}</span>
                        <p className="text-xs text-silver mt-0.5">{op.detail}</p>
                      </div>
                      <div className="font-mono text-sm text-porcelain tabular-nums">
                        {formatInt(op.cu)} CU{" "}
                        <span className="text-xs text-silver">({pct.toFixed(1)}%)</span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#161c26]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-spectral to-champagne"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-line grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
              <div>
                <div className="text-silver">ML-DSA-44 Public Key</div>
                <div className="mt-1 text-porcelain">{formatInt(MLDSA44_SIZES.publicKeyBytes)} B</div>
              </div>
              <div>
                <div className="text-silver">PkStateAccount PDA</div>
                <div className="mt-1 text-porcelain">{formatInt(MLDSA44_SIZES.pkStateBytes)} B</div>
              </div>
              <div>
                <div className="text-silver">Signature Size</div>
                <div className="mt-1 text-porcelain">{formatInt(MLDSA44_SIZES.signatureBytes)} B</div>
              </div>
              <div>
                <div className="text-silver">Signed Payload</div>
                <div className="mt-1 text-porcelain">{formatInt(MLDSA44_SIZES.payloadBytes)} B (10x32B)</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5 · $GRIFU Ecosystem Token & Principal-Safe Burn Model */}
      <section className="qp-theme-light qp-section">
        <div className="qp-container space-y-10">
          <SectionHeader
            align="split"
            eyebrow={`04 · ${TOKEN_TICKER} Ecosystem Alignment`}
            title="Zero fee on principal. Realized vault yield fuels deterministic burn."
            lede={`Depositors never pay entry or exit fees on USDC principal. Only when a personal GrifumVault realizes net positive lending profit above high-water cost basis does a 3.00% (300 bps) performance share route to Solana's canonical 1nc1nerator sink alongside ${TOKEN_TICKER} ecosystem alignment.`}
          />

          <TokenContractBox slot="utility" tone="light" />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="qp-card p-6 space-y-2.5">
              <div className="qp-eyebrow">Principal Protection</div>
              <div className="text-2xl font-medium text-fg tabular-nums">0.00% Fee</div>
              <p className="text-sm text-fg-2">
                Ceiling rounding on pro-rata cost basis ensures principal is never skimmed during
                partial or full redemptions.
              </p>
            </div>
            <div className="qp-card p-6 space-y-2.5">
              <div className="qp-eyebrow">Realized Yield Burn</div>
              <div className="text-2xl font-medium text-fg tabular-nums">300 bps (3.00%)</div>
              <p className="text-sm text-fg-2">
                Assessed strictly on net positive realized yield above cost basis and loss
                carryforward, routed to <code className="qp-code">1nc1nerator111...</code>.
              </p>
            </div>
            <div className="qp-card p-6 space-y-2.5">
              <div className="qp-eyebrow">Unhosted Recovery</div>
              <div className="text-2xl font-medium text-fg flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-ok" />
                MIT Open CLI
              </div>
              <p className="text-sm text-fg-2">
                Every depositor can reconstruct exit payloads, stream ML-DSA-44 chunks, and
                withdraw directly via Solana RPC if <code className="qp-code">grifum.xyz</code> is
                offline.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
