"use client";

import React from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import { GlassBadge, GlassButton } from "@grifum/ui";
import { PageHero, SectionHeader, SpecList } from "@/components/editorial/Editorial";
import { useGrifumApp } from "@/context/GrifumAppContext";
import { formatInt } from "@/lib/evidence";

function fmtUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "Reading Solana RPC...";
  return `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export default function TransparencyPage() {
  const { liveTelemetry, telemetryLoading, telemetryError, refreshTelemetry } = useGrifumApp();

  return (
    <div>
      <PageHero
        eyebrow="Live Solana Mainnet Telemetry"
        title="Every vault address, reserve vault, and rate verified onchain."
        lede="Grifum reads Solana Mainnet RPC accounts and Kamino Main Market USDC reserve state directly so depositors can verify liquidity, utilization, and collateral backing in real time."
        actions={
          <GlassButton
            variant="secondary"
            size="md"
            disabled={telemetryLoading}
            onClick={() => void refreshTelemetry()}
          >
            <RefreshCw className={`h-4 w-4 ${telemetryLoading ? "animate-spin" : ""}`} />
            Refresh Solana Telemetry
          </GlassButton>
        }
        meta={[
          {
            label: "Solana Slot",
            value: liveTelemetry?.slot ? formatInt(liveTelemetry.slot) : "Syncing...",
          },
          {
            label: "Supply APY",
            value:
              liveTelemetry?.supplyApyPercent !== null &&
              liveTelemetry?.supplyApyPercent !== undefined
                ? `${liveTelemetry.supplyApyPercent.toFixed(2)}%`
                : "Live Pool",
          },
          {
            label: "Available Vault USDC",
            value: fmtUsd(liveTelemetry?.vaultAvailableLiquidityUsdc),
          },
          {
            label: "Reserve Utilization",
            value:
              liveTelemetry?.utilizationPercent !== null &&
              liveTelemetry?.utilizationPercent !== undefined
                ? `${liveTelemetry.utilizationPercent.toFixed(1)}%`
                : "Onchain",
          },
        ]}
      />

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeader
              eyebrow="01 · Real-Time Reserve Metrics"
              title="Kamino Main Market USDC state."
            />
            {liveTelemetry?.fetchedAt ? (
              <GlassBadge tone="mainnet">
                Updated {new Date(liveTelemetry.fetchedAt).toLocaleTimeString()}
              </GlassBadge>
            ) : null}
          </div>

          {telemetryError ? (
            <div className="rounded-xl border border-gold/40 bg-gold-soft p-4 text-xs text-gold">
              RPC notice: {telemetryError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="qp-card p-6 space-y-1.5">
              <div className="qp-eyebrow">Total Market USDC Supply</div>
              <div className="text-2xl font-medium text-fg tabular-nums">
                {fmtUsd(liveTelemetry?.totalMarketSupplyUsdc ?? liveTelemetry?.vaultAvailableLiquidityUsdc)}
              </div>
              <p className="text-xs text-fg-3">Supplied + borrowed principal in reserve</p>
            </div>
            <div className="qp-card p-6 space-y-1.5">
              <div className="qp-eyebrow">Unborrowed Vault USDC</div>
              <div className="text-2xl font-medium text-fg tabular-nums">
                {fmtUsd(liveTelemetry?.vaultAvailableLiquidityUsdc)}
              </div>
              <p className="text-xs text-fg-3">SPL balance in Bgq7trRg...4qw6</p>
            </div>
            <div className="qp-card p-6 space-y-1.5">
              <div className="qp-eyebrow">Total Market Borrows</div>
              <div className="text-2xl font-medium text-fg tabular-nums">
                {fmtUsd(liveTelemetry?.totalMarketBorrowUsdc)}
              </div>
              <p className="text-xs text-fg-3">Overcollateralized borrower demand</p>
            </div>
            <div className="qp-card p-6 space-y-1.5">
              <div className="qp-eyebrow">Collateral cUSDC Supply</div>
              <div className="text-2xl font-medium text-fg tabular-nums">
                {liveTelemetry?.collateralSupplyShares
                  ? liveTelemetry.collateralSupplyShares.toLocaleString("en-US", {
                      maximumFractionDigits: 0,
                    })
                  : "Syncing..."}
              </div>
              <p className="text-xs text-fg-3">SPL mint B8V6WVjP...a7D</p>
            </div>
          </div>
        </div>
      </section>

      <section className="qp-section">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="02 · Canonical Solana Accounts"
            title="Verify every address independently on Solscan."
          />

          <SpecList
            rows={[
              {
                term: "SPL USDC Mint (6 decimals)",
                detail: (
                  <a
                    href={`https://solscan.io/token/${SOLANA_MAINNET_EXTERNAL.usdc.mint}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="qp-link inline-flex items-center gap-1"
                  >
                    {SOLANA_MAINNET_EXTERNAL.usdc.mint}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ),
                mono: true,
              },
              {
                term: "Kamino Lending Program (KLend)",
                detail: (
                  <a
                    href={`https://solscan.io/account/${SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.programId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="qp-link inline-flex items-center gap-1"
                  >
                    {SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.programId}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ),
                mono: true,
              },
              {
                term: "Kamino Main Market",
                detail: (
                  <a
                    href={`https://solscan.io/account/${SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.market}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="qp-link inline-flex items-center gap-1"
                  >
                    {SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.market}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ),
                mono: true,
              },
              {
                term: "Kamino USDC Reserve",
                detail: (
                  <a
                    href={`https://solscan.io/account/${SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="qp-link inline-flex items-center gap-1"
                  >
                    {SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ),
                mono: true,
              },
              {
                term: "Kamino USDC Liquidity Vault",
                detail: (
                  <a
                    href={`https://solscan.io/account/${SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.liquiditySupplyVault}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="qp-link inline-flex items-center gap-1"
                  >
                    {SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.liquiditySupplyVault}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ),
                mono: true,
              },
              {
                term: "Solana Canonical Burn Sink",
                detail: (
                  <a
                    href={`https://solscan.io/account/${SOLANA_MAINNET_PROGRAMS.incineratorBurnSink}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="qp-link inline-flex items-center gap-1"
                  >
                    {SOLANA_MAINNET_PROGRAMS.incineratorBurnSink}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ),
                mono: true,
              },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
