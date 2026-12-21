"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, CheckCircle2, Cpu, ExternalLink, Wallet } from "lucide-react";
import { formatUnits, SOLANA_MAINNET_EXTERNAL } from "@grifum/config";
import type { SolanaSimulationSummary } from "@grifum/sdk";
import { GlassBadge, GlassButton, GlassCard } from "@grifum/ui";
import { AppSubNav } from "@/components/layout/AppSubNav";
import { TxStatusBanner } from "@/components/wallet/TxStatusBanner";
import { useGrifumApp } from "@/context/GrifumAppContext";

function fmtUsd(n: number): string {
  return `$${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SupplyUsdcPage() {
  const {
    isWalletConnected,
    setConnectModalOpen,
    walletUsdcBalance,
    walletSolLamports,
    supplyDirectUsdc,
    simulateDirectUsdcSupply,
    personalVault,
    depositPersonalVaultUsdc,
    clearTxState,
    liveTelemetry,
  } = useGrifumApp();

  const [custodyMode, setCustodyMode] = useState<"direct" | "pq-vault">("direct");
  const [amountInput, setAmountInput] = useState("100");
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<SolanaSimulationSummary | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmedSig, setConfirmedSig] = useState<string | null>(null);

  const walletUsdc = Number(formatUnits(walletUsdcBalance, 6));
  const walletSol = Number(formatUnits(walletSolLamports, 9));
  const parsed = Number(amountInput);
  const validAmount = Number.isFinite(parsed) && parsed > 0;
  const apy = liveTelemetry?.supplyApyPercent ?? null;
  const estAnnual = validAmount && apy !== null ? parsed * (apy / 100) : null;

  const setFraction = (ratio: number) => {
    clearTxState();
    setLocalError(null);
    if (walletUsdc <= 0) {
      setAmountInput("0");
      return;
    }
    const val = ratio === 1 ? walletUsdc : Math.floor(walletUsdc * ratio * 100) / 100;
    setAmountInput(val.toFixed(6).replace(/\.?0+$/, "") || "0");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setConfirmedSig(null);
    clearTxState();

    if (!isWalletConnected) {
      setConnectModalOpen(true);
      return;
    }
    if (!validAmount) {
      setLocalError("Enter a valid USDC amount greater than zero.");
      return;
    }
    if (parsed > walletUsdc) {
      setLocalError(`Insufficient SPL USDC in wallet (${fmtUsd(walletUsdc)} available).`);
      return;
    }

    setSubmitting(true);
    try {
      const sig =
        custodyMode === "pq-vault" && personalVault
          ? await depositPersonalVaultUsdc(parsed)
          : await supplyDirectUsdc(parsed);
      setConfirmedSig(sig);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to supply USDC");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulate = async () => {
    setLocalError(null);
    setSimulating(true);
    try {
      const res = await simulateDirectUsdcSupply(validAmount ? parsed : 1);
      setSimResult(res);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Mainnet simulation failed");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="qp-container py-10 lg:py-14">
      <AppSubNav />
      <TxStatusBanner />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <GlassCard variant="elevated" className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="qp-eyebrow">Solana Mainnet · SPL USDC</div>
              <h1 className="mt-1 text-2xl font-medium text-fg">
                Supply USDC to Kamino Main Market
              </h1>
            </div>
            <GlassBadge tone="mainnet">0.00% Entry Fee</GlassBadge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setCustodyMode("direct")}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                custodyMode === "direct"
                  ? "border-accent bg-accent-soft/55"
                  : "border-line bg-sunken/40 hover:border-line-strong"
              }`}
            >
              <div className="text-sm font-medium text-fg">Direct Kamino Supply</div>
              <p className="mt-1 text-xs text-fg-2">
                1-click supply into Kamino KLend. Liquid cUSDC held in your wallet ATA (0% fee).
              </p>
            </button>

            <button
              type="button"
              onClick={() => setCustodyMode("pq-vault")}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                custodyMode === "pq-vault"
                  ? "border-accent bg-accent-soft/55"
                  : "border-line bg-sunken/40 hover:border-line-strong"
              }`}
            >
              <div className="text-sm font-medium text-fg">Personal ML-DSA-44 Vault</div>
              <p className="mt-1 text-xs text-fg-2">
                Locks withdrawal behind your 2,420-byte FIPS 204 post-quantum keypair.
              </p>
            </button>
          </div>

          {custodyMode === "pq-vault" && !personalVault ? (
            <div className="rounded-xl border border-gold/40 bg-gold-soft p-4 text-xs text-fg-2 space-y-2">
              <div className="font-medium text-fg">
                Activate your personal GrifumVault PDA before vault custody deposits.
              </div>
              <p>
                Generate and verify your encrypted ML-DSA-44 backup in{" "}
                <Link href="/app/security" className="qp-link">
                  PQ Keys &amp; Backup
                </Link>
                , then activate your PDA on the Overview tab.
              </p>
            </div>
          ) : null}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="usdc-amount" className="font-medium text-fg-2">
                  Amount (SPL USDC)
                </label>
                <span className="font-mono text-fg-3">
                  Available: {fmtUsd(walletUsdc)} · {walletSol.toFixed(4)} SOL
                </span>
              </div>
              <input
                id="usdc-amount"
                type="number"
                step="any"
                min="0"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="qp-input font-mono text-lg"
              />
              <div className="flex items-center gap-2">
                {[0.25, 0.5, 0.75, 1].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setFraction(r)}
                    className="rounded-md border border-line bg-sunken px-2.5 py-1 font-mono text-xs text-fg-2 hover:text-fg cursor-pointer"
                  >
                    {r === 1 ? "Max" : `${r * 100}%`}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-sunken p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-fg-3">Target Solana Program</span>
                <span className="font-mono text-fg">
                  Kamino KLend ({SOLANA_MAINNET_EXTERNAL.kaminoMainMarket.programId.slice(0, 8)}...)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-fg-3">Current Variable Supply APY</span>
                <span className="font-mono text-ok">
                  {apy !== null ? `${apy.toFixed(2)}%` : "Live Pool Rate"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-fg-3">Projected Annualized Interest</span>
                <span className="font-mono text-fg">
                  {estAnnual !== null ? `${fmtUsd(estAnnual)} / yr` : "Variable"}
                </span>
              </div>
            </div>

            {localError ? (
              <div className="rounded-lg border border-bad/40 bg-bad-soft px-3.5 py-2.5 text-xs text-bad">
                {localError}
              </div>
            ) : null}

            {confirmedSig ? (
              <div className="rounded-lg border border-ok/40 bg-ok-soft px-3.5 py-2.5 text-xs text-ok flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  USDC supply transaction broadcast
                </span>
                <a
                  href={`https://solscan.io/tx/${confirmedSig}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline inline-flex items-center gap-1"
                >
                  Solscan
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ) : null}

            {simResult ? (
              <div className="rounded-xl border border-accent/40 bg-accent-soft/35 p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-fg inline-flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-accent" />
                    {simResult.ok
                      ? "Solana Mainnet Simulation Passed"
                      : "Solana Mainnet CPI Preflight Executed"}
                  </span>
                  <span className="font-mono text-fg-2">
                    {simResult.unitsConsumed.toLocaleString("en-US")} CU
                    {simResult.oracleUsdcPrice ? ` · Scope USDC $${simResult.oracleUsdcPrice}` : ""}
                  </span>
                </div>
                {simResult.executedStages.length > 0 ? (
                  <div className="font-mono text-[11px] text-fg-2">
                    {simResult.executedStages.join(" -> ")}
                  </div>
                ) : null}
                {simResult.note ? <div className="text-fg-3">{simResult.note}</div> : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <GlassButton
                type="button"
                variant="secondary"
                size="lg"
                fullWidth
                disabled={simulating || submitting}
                onClick={() => void handleSimulate()}
              >
                <Cpu className="w-4 h-4" />
                {simulating ? "Simulating on Mainnet..." : "Simulate on Mainnet"}
              </GlassButton>

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={submitting || (custodyMode === "pq-vault" && !personalVault)}
              >
                {isWalletConnected ? (
                  <>
                    <ArrowDownToLine className="w-4 h-4" />
                    {submitting ? "Awaiting Solana Wallet..." : "Supply USDC on Solana"}
                  </>
                ) : (
                  <>
                    <Wallet className="w-4 h-4" />
                    Connect Solana Wallet
                  </>
                )}
              </GlassButton>
            </div>
          </form>
        </GlassCard>

        <GlassCard className="lg:col-span-5 space-y-4">
          <div className="qp-eyebrow">Execution Details</div>
          <h2 className="text-lg font-medium text-fg">How SPL USDC supply works</h2>
          <ul className="space-y-3 text-sm text-fg-2 leading-relaxed">
            <li>
              <strong>1. Idempotent ATA creation:</strong> If your wallet does not yet have a{" "}
              <code className="qp-code">cUSDC</code> Associated Token Account, the transaction
              prepends SPL <code className="qp-code">CreateIdempotent</code> automatically.
            </li>
            <li>
              <strong>2. Oracle &amp; reserve refresh:</strong> Calls{" "}
              <code className="qp-code">refresh_reserve</code> against Kamino&apos;s Scope Oracle
              in the same atomic Solana transaction before depositing liquidity.
            </li>
            <li>
              <strong>3. Zero principal fee:</strong> 100% of supplied USDC enters{" "}
              <code className="qp-code">Bgq7trRg...4qw6</code> on Kamino Main Market.
            </li>
          </ul>
        </GlassCard>
      </div>
    </div>
  );
}
