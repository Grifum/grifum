"use client";

import React, { useState } from "react";
import { ExternalLink, ShieldCheck, Wallet, X } from "lucide-react";
import { GlassBadge, GlassButton } from "@grifum/ui";
import { useGrifumApp } from "@/context/GrifumAppContext";

export function ConnectWalletModal() {
  const {
    connectModalOpen,
    setConnectModalOpen,
    availableWallets,
    connectSolanaWallet,
    rpcUrl,
    setCustomRpcUrl,
    resetCustomRpcUrl,
  } = useGrifumApp();

  const [rpcDraft, setRpcDraft] = useState(rpcUrl);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRpc, setShowRpc] = useState(false);

  if (!connectModalOpen) return null;

  const handleSelect = async (walletId: string) => {
    setErrorMsg(null);
    setConnectingId(walletId);
    try {
      await connectSolanaWallet(walletId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to connect Solana wallet");
    } finally {
      setConnectingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Connect Solana Wallet"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 p-4 backdrop-blur-sm"
    >
      <div className="qp-theme-light w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <GlassBadge tone="mainnet">Solana Mainnet</GlassBadge>
              <GlassBadge tone="verified">SPL USDC</GlassBadge>
            </div>
            <h2 className="mt-2.5 text-xl font-medium tracking-tight text-fg">
              Connect a Solana wallet
            </h2>
            <p className="mt-1 text-xs text-fg-2">
              Your Ed25519 wallet pays Solana transaction fees and supplies USDC. Vault exit authorization uses an independent local ML-DSA-44 lattice key.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConnectModalOpen(false)}
            aria-label="Close wallet dialog"
            className="rounded-lg p-1.5 text-fg-3 hover:bg-sunken hover:text-fg cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-2.5">
          {availableWallets.map((wallet) => (
            <div
              key={wallet.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-sunken/55 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-accent shrink-0" />
                  <span className="text-sm font-medium text-fg">{wallet.name}</span>
                  {wallet.detected ? (
                    <GlassBadge tone="mainnet">Detected</GlassBadge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-fg-3">{wallet.subtitle}</p>
              </div>
              {wallet.detected ? (
                <GlassButton
                  size="sm"
                  variant="primary"
                  disabled={connectingId !== null}
                  onClick={() => void handleSelect(wallet.id)}
                >
                  {connectingId === wallet.id ? "Connecting..." : "Connect"}
                </GlassButton>
              ) : (
                <a
                  href={wallet.installUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-medium text-fg-2 hover:text-fg"
                >
                  Install
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>

        {errorMsg ? (
          <div className="mt-4 rounded-lg border border-bad/40 bg-bad-soft px-3.5 py-2.5 text-xs text-bad">
            {errorMsg}
          </div>
        ) : null}

        <div className="mt-5 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => setShowRpc((s) => !s)}
            className="flex items-center gap-1.5 text-xs font-medium text-fg-3 hover:text-fg cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            {showRpc ? "Hide custom Solana RPC" : "Configure custom Solana RPC (Helius / Triton / QuickNode)"}
          </button>
          {showRpc ? (
            <div className="mt-3 space-y-2">
              <input
                type="url"
                value={rpcDraft}
                onChange={(e) => setRpcDraft(e.target.value)}
                placeholder="https://api.mainnet-beta.solana.com"
                className="qp-input font-mono text-xs"
              />
              <div className="flex items-center gap-2">
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCustomRpcUrl(rpcDraft);
                    setShowRpc(false);
                  }}
                >
                  Save RPC
                </GlassButton>
                <GlassButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    resetCustomRpcUrl();
                    setRpcDraft("https://api.mainnet-beta.solana.com");
                  }}
                >
                  Reset Default
                </GlassButton>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
