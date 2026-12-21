"use client";

import React, { useState } from "react";
import { ArrowUpRight, RefreshCw, Search } from "lucide-react";
import { SOLANA_MAINNET_CLUSTER, SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_PROGRAMS } from "@grifum/config";
import { SolanaRpcClient, type SolanaWalletPositionSnapshot } from "@grifum/sdk";
import { GlassBadge, GlassButton } from "@grifum/ui";
import { PageHero, SectionHeader, SpecList } from "@/components/editorial/Editorial";
import { useGrifumApp } from "@/context/GrifumAppContext";
import { formatInt } from "@/lib/evidence";
import { getStaticTokenInfo } from "@/lib/token";

function fmtUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "Reading Solana RPC...";
  return `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export default function TransparencyPage() {
  const { rpcUrl, walletAddress, liveTelemetry, telemetryLoading, telemetryError, refreshTelemetry } =
    useGrifumApp();

  const [scanInput, setScanInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSnapshot, setScanSnapshot] = useState<SolanaWalletPositionSnapshot | null>(null);

  const runAddressScan = async (overrideAddr?: string) => {
    const target = (overrideAddr ?? scanInput).trim();
    if (!target) {
      setScanError("Enter a Solana Base58 wallet address to inspect.");
      return;
    }
    setScanError(null);
    setScanning(true);
    try {
      const rpc = new SolanaRpcClient(rpcUrl, SOLANA_MAINNET_CLUSTER.fallbackRpcUrl);
      const tokenInfo =
        (typeof window !== "undefined" ? window.__GRIFUM_STAGE1__ : undefined) ??
        getStaticTokenInfo();
      const snap = await rpc.inspectWalletPosition({
        address: target,
        shareExchangeRate: liveTelemetry?.shareExchangeRate ?? 1.0,
        grifuMint: tokenInfo?.ca ?? null,
      });
      setScanSnapshot(snap);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Unable to read Solana wallet balances");
    } finally {
      setScanning(false);
    }
  };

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

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="02 · Read-Only Solana Wallet &amp; Position Scanner"
            title="Inspect any Solana wallet without connecting."
            lede="Query live Mainnet SOL, SPL USDC, Kamino cUSDC shares, and $GRIFU holdings for any Solana Base58 address directly via RPC."
          />

          <div className="qp-panel p-6 sm:p-8 space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAddressScan();
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Paste any Solana Base58 wallet address..."
                className="qp-input font-mono text-xs flex-1"
              />
              <div className="flex flex-wrap items-center gap-2">
                {walletAddress ? (
                  <GlassButton
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setScanInput(walletAddress);
                      void runAddressScan(walletAddress);
                    }}
                  >
                    My Wallet
                  </GlassButton>
                ) : (
                  <GlassButton
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      const sample = "4K3a2ucXiGvuMJMPNneRDyzmNp6i4RdzXJmBdWwGwPEh";
                      setScanInput(sample);
                      void runAddressScan(sample);
                    }}
                  >
                    Sample Mainnet Wallet
                  </GlassButton>
                )}
                <GlassButton type="submit" variant="primary" disabled={scanning}>
                  <Search className="h-4 w-4" />
                  {scanning ? "Reading RPC..." : "Inspect Wallet"}
                </GlassButton>
              </div>
            </form>

            {scanError ? (
              <div className="rounded-lg border border-bad/40 bg-bad-soft px-3.5 py-2.5 text-xs text-bad">
                {scanError}
              </div>
            ) : null}

            {scanSnapshot ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                <div className="qp-card p-4 space-y-1">
                  <div className="qp-eyebrow">Native SOL</div>
                  <div className="text-xl font-medium text-fg tabular-nums font-mono">
                    {scanSnapshot.solUi.toFixed(4)} SOL
                  </div>
                  <div className="text-[11px] text-fg-3">Fee-payer balance</div>
                </div>
                <div className="qp-card p-4 space-y-1">
                  <div className="qp-eyebrow">Liquid SPL USDC</div>
                  <div className="text-xl font-medium text-fg tabular-nums font-mono">
                    {fmtUsd(scanSnapshot.usdcUi)}
                  </div>
                  <div className="text-[11px] text-fg-3">Wallet ATA balance</div>
                </div>
                <div className="qp-card p-4 space-y-1">
                  <div className="qp-eyebrow">Kamino Supplied USDC</div>
                  <div className="text-xl font-medium text-ok tabular-nums font-mono">
                    {fmtUsd(scanSnapshot.estimatedSuppliedUsdcUi)}
                  </div>
                  <div className="text-[11px] text-fg-3 font-mono">
                    {scanSnapshot.cUsdcSharesUi.toFixed(4)} cUSDC
                  </div>
                </div>
                <div className="qp-card p-4 space-y-1">
                  <div className="qp-eyebrow">$GRIFU Balance</div>
                  <div className="text-xl font-medium text-fg tabular-nums font-mono">
                    {scanSnapshot.grifuUi !== null
                      ? scanSnapshot.grifuUi.toLocaleString("en-US", { maximumFractionDigits: 2 })
                      : "0"}
                  </div>
                  <div className="text-[11px] text-fg-3">Official SPL mint</div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="qp-section">
        <div className="qp-container space-y-8">
          <SectionHeader
            eyebrow="03 · Canonical Solana Accounts"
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
