"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpFromLine, CheckCircle2, Cpu, ShieldCheck, Wallet } from "lucide-react";
import { formatUnits, parseUnits } from "@grifum/config";
import { calculateYieldFeeBreakdown, type SolanaSimulationSummary } from "@grifum/sdk";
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

export default function WithdrawUsdcPage() {
  const {
    isWalletConnected,
    walletAddress,
    setConnectModalOpen,
    directSuppliedShares,
    directSuppliedAssets,
    simulateDirectUsdcWithdraw,
    withdrawDirectUsdc,
    pqKeyPair,
    personalVault,
    signAndWithdrawVaultUsdc,
    clearTxState,
  } = useGrifumApp();

  const [sourceMode, setSourceMode] = useState<"direct" | "pq-vault">("direct");
  const [amountInput, setAmountInput] = useState("100");
  const [redeemAll, setRedeemAll] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<SolanaSimulationSummary | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [sigBytes, setSigBytes] = useState<number | null>(null);

  useEffect(() => {
    if (walletAddress && !recipient) setRecipient(walletAddress);
  }, [recipient, walletAddress]);

  const directMax = Number(formatUnits(directSuppliedAssets, 6));
  const vaultMax = personalVault
    ? Number(formatUnits(personalVault.grossPositionAssets, 6))
    : 0;
  const activeMax = sourceMode === "pq-vault" ? vaultMax : directMax;
  const reqAmount = redeemAll ? activeMax : Number(amountInput);
  const validAmount = Number.isFinite(reqAmount) && reqAmount > 0;

  const feePreview = useMemo(() => {
    if (sourceMode !== "pq-vault" || !personalVault || personalVault.totalShares === 0n || !validAmount) {
      return null;
    }
    const grossRaw = parseUnits(Math.min(reqAmount, vaultMax).toFixed(6), 6);
    const shares =
      personalVault.grossPositionAssets > 0n
        ? (personalVault.totalShares * grossRaw) / personalVault.grossPositionAssets
        : 0n;
    if (shares <= 0n) return null;
    return calculateYieldFeeBreakdown({
      totalVaultShares: personalVault.totalShares,
      sharesToBurn: shares,
      grossAssetsOut: grossRaw,
      costBasisAssets: personalVault.costBasisAssets,
      lossCarryforwardAssets: personalVault.lossCarryforwardAssets,
      feeBps: personalVault.protocolFeeBps,
      burnSinkConfigured: true,
    });
  }, [personalVault, reqAmount, sourceMode, validAmount, vaultMax]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSigBytes(null);
    clearTxState();

    if (!isWalletConnected && sourceMode === "direct") {
      setConnectModalOpen(true);
      return;
    }
    if (!validAmount) {
      setLocalError("Enter a valid USDC withdrawal amount.");
      return;
    }
    if (!recipient.trim()) {
      setLocalError("Enter a valid destination Solana Base58 address.");
      return;
    }

    setSubmitting(true);
    try {
      if (sourceMode === "pq-vault") {
        const res = await signAndWithdrawVaultUsdc({
          amountUsdc: reqAmount,
          recipient: recipient.trim(),
          redeemAll,
        });
        setSigBytes(res.signatureBytes);
      } else {
        await withdrawDirectUsdc({
          amountUsdc: reqAmount,
          recipient: recipient.trim(),
          redeemAll,
        });
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Withdrawal failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateRedeem = async () => {
    setLocalError(null);
    setSimulating(true);
    try {
      const res = await simulateDirectUsdcWithdraw({
        amountUsdc: validAmount ? reqAmount : 1,
        recipient: recipient.trim() || undefined,
      });
      setSimResult(res);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Redeem simulation failed");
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
              <div className="qp-eyebrow">Redeem cUSDC to SPL USDC</div>
              <h1 className="mt-1 text-2xl font-medium text-fg">Withdraw USDC</h1>
            </div>
            <GlassBadge tone="verified">
              {sourceMode === "pq-vault" ? "ML-DSA-44 Exit Auth" : "Direct Kamino Redeem"}
            </GlassBadge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSourceMode("direct")}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                sourceMode === "direct"
                  ? "border-accent bg-accent-soft/55"
                  : "border-line bg-sunken/40"
              }`}
            >
              <div className="text-sm font-medium text-fg">Direct Wallet cUSDC</div>
              <p className="mt-1 text-xs text-fg-2">
                Available: {fmtUsd(directMax)} ({directSuppliedShares.toString()} raw shares)
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSourceMode("pq-vault")}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                sourceMode === "pq-vault"
                  ? "border-accent bg-accent-soft/55"
                  : "border-line bg-sunken/40"
              }`}
            >
              <div className="text-sm font-medium text-fg">Personal ML-DSA-44 Vault</div>
              <p className="mt-1 text-xs text-fg-2">
                Available: {fmtUsd(vaultMax)} · Requires local FIPS 204 signature
              </p>
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="withdraw-usdc" className="font-medium text-fg-2">
                  Amount to Redeem (USDC)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setRedeemAll(true);
                    setAmountInput(activeMax.toFixed(6).replace(/\.?0+$/, "") || "0");
                  }}
                  className="font-mono text-accent hover:underline cursor-pointer"
                >
                  Max ({fmtUsd(activeMax)})
                </button>
              </div>
              <input
                id="withdraw-usdc"
                type="number"
                step="any"
                min="0"
                value={amountInput}
                onChange={(e) => {
                  setRedeemAll(false);
                  setAmountInput(e.target.value);
                }}
                className="qp-input font-mono text-lg"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="sol-recipient" className="text-xs font-medium text-fg-2">
                Destination Solana Wallet (Base58)
              </label>
              <input
                id="sol-recipient"
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Enter Solana Base58 Pubkey..."
                className="qp-input font-mono text-xs"
              />
            </div>

            {feePreview ? (
              <div className="rounded-xl border border-line bg-sunken p-4 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-fg-3">Principal Cost Basis Protected</span>
                  <span className="font-mono text-fg">
                    {fmtUsd(Number(formatUnits(feePreview.proRataBasis, 6)))} (0% fee)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-3">3.00% Net Yield Burn (1nc1nerator)</span>
                  <span className="font-mono text-fg">
                    {fmtUsd(Number(formatUnits(feePreview.feeAssets, 6)))}
                  </span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-fg">Net USDC to Recipient</span>
                  <span className="font-mono text-ok">
                    {fmtUsd(Number(formatUnits(feePreview.netUserAssets, 6)))}
                  </span>
                </div>
              </div>
            ) : null}

            {sourceMode === "pq-vault" && !pqKeyPair ? (
              <div className="rounded-lg border border-gold/40 bg-gold-soft p-3.5 text-xs text-fg-2">
                Unlock your local ML-DSA-44 key in{" "}
                <Link href="/app/security" className="qp-link">
                  PQ Keys &amp; Backup
                </Link>{" "}
                to sign a personal vault exit.
              </div>
            ) : null}

            {sigBytes ? (
              <div className="rounded-lg border border-ok/40 bg-ok-soft p-3.5 text-xs text-ok flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Signed &amp; verified {sigBytes.toLocaleString()}-byte ML-DSA-44 exit payload across
                3 MTU-safe chunks.
              </div>
            ) : null}

            {localError ? (
              <div className="rounded-lg border border-bad/40 bg-bad-soft p-3.5 text-xs text-bad">
                {localError}
              </div>
            ) : null}

            {simResult ? (
              <div className="rounded-xl border border-accent/40 bg-accent-soft/35 p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-fg inline-flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-accent" />
                    {simResult.ok
                      ? "Solana Mainnet Redeem Simulation Passed"
                      : "Solana Mainnet Redeem Preflight Executed"}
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
                onClick={() => void handleSimulateRedeem()}
              >
                <Cpu className="w-4 h-4" />
                {simulating ? "Simulating Redeem..." : "Simulate Redeem"}
              </GlassButton>

              <GlassButton type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
                {sourceMode === "pq-vault" ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    {submitting ? "Signing ML-DSA-44 Exit..." : "Sign ML-DSA-44 & Withdraw USDC"}
                  </>
                ) : isWalletConnected ? (
                  <>
                    <ArrowUpFromLine className="w-4 h-4" />
                    {submitting ? "Awaiting Solana Wallet..." : "Redeem USDC from Kamino"}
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
          <div className="qp-eyebrow">Post-Quantum Exit Mechanics</div>
          <h2 className="text-lg font-medium text-fg">MTU-Safe Signature Streaming</h2>
          <p className="text-sm text-fg-2 leading-relaxed">
            A NIST FIPS 204 ML-DSA-44 signature is exactly 2,420 bytes. On Solana, Grifum streams
            those 2,420 bytes across three 820-byte <code className="qp-code">write_sig_chunk</code>{" "}
            instructions into an ephemeral <code className="qp-code">SigVerifyBuffer</code> PDA,
            verifies Algorithm 7 in 348,420 CU, redeems Kamino cUSDC, and refunds buffer rent in the
            final exit instruction.
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
