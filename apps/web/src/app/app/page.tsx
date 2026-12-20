"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ExternalLink,
  KeyRound,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { formatUnits, SOLANA_MAINNET_EXTERNAL } from "@grifum/config";
import { GlassBadge, GlassButton, GlassCard, GlassStatTile, HexDataPill } from "@grifum/ui";
import { AppSubNav } from "@/components/layout/AppSubNav";
import { TxStatusBanner } from "@/components/wallet/TxStatusBanner";
import { useGrifumApp } from "@/context/GrifumAppContext";

function fmtUsd(n: number): string {
  return `$${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function EarnAppOverviewPage() {
  const {
    isWalletConnected,
    walletAddress,
    connectedWalletName,
    setConnectModalOpen,
    walletUsdcBalance,
    walletSolLamports,
    directSuppliedAssets,
    directSuppliedShares,
    pqKeyPair,
    activeKeyCommitment,
    backupEnvelope,
    backupConfirmed,
    personalVault,
    deployPersonalVault,
    liveTelemetry,
  } = useGrifumApp();

  const [activatingVault, setActivatingVault] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);

  const usdcWallet = Number(formatUnits(walletUsdcBalance, 6));
  const solWallet = Number(formatUnits(walletSolLamports, 9));
  const directUsdc = Number(formatUnits(directSuppliedAssets, 6));
  const vaultUsdc = personalVault
    ? Number(formatUnits(personalVault.grossPositionAssets, 6))
    : 0;
  const totalSupplied = directUsdc + vaultUsdc;

  const apyText =
    liveTelemetry?.supplyApyPercent !== null && liveTelemetry?.supplyApyPercent !== undefined
      ? `${liveTelemetry.supplyApyPercent.toFixed(2)}%`
      : "Live";

  const handleActivateVault = async () => {
    setVaultError(null);
    setActivatingVault(true);
    try {
      await deployPersonalVault();
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : "Failed to activate personal vault");
    } finally {
      setActivatingVault(false);
    }
  };

  return (
    <div className="qp-container py-10 lg:py-14">
      <AppSubNav />
      <TxStatusBanner />

      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="qp-eyebrow">Grifum Earn · Solana Mainnet</div>
          <h1 className="mt-1 text-3xl font-medium tracking-tight text-fg">
            USDC Yield &amp; Post-Quantum Vault Overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/app/deposit">
            <GlassButton variant="primary">
              <ArrowDownToLine className="w-4 h-4" />
              Supply USDC
            </GlassButton>
          </Link>
          <Link href="/app/withdraw">
            <GlassButton variant="secondary">
              <ArrowUpFromLine className="w-4 h-4" />
              Withdraw
            </GlassButton>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <GlassStatTile
          label="Total Supplied Position"
          value={fmtUsd(totalSupplied)}
          subValue={`${directSuppliedShares > 0n ? "Active cUSDC shares" : "0.00 cUSDC"} · Solana`}
        />
        <GlassStatTile
          label="Kamino USDC Supply APY"
          value={apyText}
          subValue="Variable borrower rate · KLend"
          accent
        />
        <GlassStatTile
          label="Wallet USDC Balance"
          value={isWalletConnected ? fmtUsd(usdcWallet) : "Not connected"}
          subValue={
            isWalletConnected
              ? `${solWallet.toFixed(4)} SOL available for fees`
              : "Connect Phantom, Solflare, or Backpack"
          }
        />
        <GlassStatTile
          label="Exit Security Mode"
          value={personalVault ? "ML-DSA-44 Active" : pqKeyPair ? "PQ Key Loaded" : "Ed25519 Direct"}
          subValue={
            personalVault
              ? `Nonce ${personalVault.nonce.toString()} · FIPS 204`
              : "Generate ML-DSA-44 key in Security tab"
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard variant="elevated" className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="qp-eyebrow">01 · Personal GrifumVault PDA</div>
              <h2 className="mt-1 text-xl font-medium text-fg">
                Post-Quantum ML-DSA-44 Vault Custody
              </h2>
            </div>
            <GlassBadge tone={personalVault ? "mainnet" : "neutral"}>
              {personalVault ? "Active PDA" : "Ready to Derive"}
            </GlassBadge>
          </div>

          <p className="text-sm text-fg-2 leading-relaxed">
            Bind an isolated Solana Program Derived Address to your 20,552-byte{" "}
            <code className="qp-code">PkStateAccount</code> commitment so withdrawals require a
            2,420-byte NIST FIPS 204 ML-DSA-44 lattice signature rather than an Ed25519 wallet key.
          </p>

          {personalVault ? (
            <div className="space-y-3 rounded-xl border border-line bg-sunken p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-fg-3">GrifumVault PDA</span>
                <HexDataPill value={personalVault.vaultAddress} headChars={10} tailChars={8} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-fg-3">PkStateAccount PDA (20,552 B)</span>
                <HexDataPill value={personalVault.pkStatePda} headChars={10} tailChars={8} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-fg-3">SHA-256 PkState Commitment</span>
                <HexDataPill value={personalVault.pkStateCommitment} headChars={10} tailChars={8} />
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-line bg-sunken p-4 text-xs text-fg-2">
              <div className="flex items-center gap-2 font-medium text-fg">
                {backupConfirmed ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-ok" />
                    Encrypted ML-DSA-44 backup verified and ready
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-gold" />
                    Step 1 required: export &amp; verify your encrypted ML-DSA-44 backup
                  </>
                )}
              </div>
              {activeKeyCommitment ? (
                <div className="font-mono text-[11.5px] break-all text-fg-3">
                  Active PkState SHA-256: {activeKeyCommitment}
                </div>
              ) : null}
            </div>
          )}

          {vaultError ? (
            <div className="rounded-lg border border-bad/40 bg-bad-soft px-3.5 py-2.5 text-xs text-bad">
              {vaultError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            {!pqKeyPair || !backupConfirmed ? (
              <Link href="/app/security">
                <GlassButton variant="primary">
                  <KeyRound className="w-4 h-4" />
                  {backupEnvelope ? "Unlock / Verify PQ Key Backup" : "Create ML-DSA-44 Key & Backup"}
                </GlassButton>
              </Link>
            ) : !personalVault ? (
              <GlassButton
                variant="primary"
                disabled={activatingVault}
                onClick={() => void handleActivateVault()}
              >
                <ShieldCheck className="w-4 h-4" />
                {activatingVault ? "Deriving & Signing PoP..." : "Activate Personal GrifumVault PDA"}
              </GlassButton>
            ) : (
              <Link href="/app/deposit">
                <GlassButton variant="primary">Supply USDC into Personal Vault</GlassButton>
              </Link>
            )}
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="qp-eyebrow">02 · Connected Solana Wallet</div>
              <h2 className="mt-1 text-xl font-medium text-fg">
                {isWalletConnected ? connectedWalletName ?? "Solana Wallet" : "No Wallet Connected"}
              </h2>
            </div>
            <Wallet className="w-5 h-5 text-accent" />
          </div>

          {isWalletConnected && walletAddress ? (
            <div className="space-y-3 text-xs">
              <HexDataPill
                label="Address"
                value={walletAddress}
                headChars={8}
                tailChars={8}
                href={`https://solscan.io/account/${walletAddress}`}
              />
              <p className="text-fg-2 leading-relaxed">
                Direct Kamino USDC supply mints liquid <code className="qp-code">cUSDC</code>{" "}
                shares directly to your Associated Token Account with zero Grifum protocol fee.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-fg-2">
                Connect Phantom, Solflare, or Backpack to read live SPL USDC balances and sign
                Kamino Main Market supply transactions.
              </p>
              <GlassButton variant="primary" onClick={() => setConnectModalOpen(true)}>
                <Wallet className="w-4 h-4" />
                Connect Solana Wallet
              </GlassButton>
            </div>
          )}

          <div className="pt-3 border-t border-line flex items-center justify-between text-xs text-fg-3">
            <span>Kamino USDC Reserve</span>
            <a
              href={`https://solscan.io/account/${SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-fg hover:text-accent font-mono"
            >
              {SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address.slice(0, 6)}...
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
