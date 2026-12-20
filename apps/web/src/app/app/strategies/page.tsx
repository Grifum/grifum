"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { SOLANA_MAINNET_EXTERNAL, SOLANA_MAINNET_STRATEGIES } from "@grifum/config";
import { GlassBadge, GlassButton, GlassCard } from "@grifum/ui";
import { AppSubNav } from "@/components/layout/AppSubNav";
import { useGrifumApp } from "@/context/GrifumAppContext";

export default function KaminoStrategiesPage() {
  const { liveTelemetry } = useGrifumApp();
  const strategy = SOLANA_MAINNET_STRATEGIES[0];

  return (
    <div className="qp-container py-10 lg:py-14">
      <AppSubNav />

      <div className="mb-8">
        <div className="qp-eyebrow">Curated Solana Yield Routing</div>
        <h1 className="mt-1 text-3xl font-medium tracking-tight text-fg">
          Kamino Main Market Strategy
        </h1>
      </div>

      <GlassCard variant="elevated" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <GlassBadge tone="mainnet">Active Reserve</GlassBadge>
              <GlassBadge tone="verified">{strategy.protocol}</GlassBadge>
            </div>
            <h2 className="mt-2 text-2xl font-medium text-fg">{strategy.name}</h2>
          </div>
          <div className="text-right">
            <div className="font-mono text-xs text-fg-3">Live Supply APY</div>
            <div className="text-3xl font-medium text-ok tabular-nums">
              {liveTelemetry?.supplyApyPercent !== null &&
              liveTelemetry?.supplyApyPercent !== undefined
                ? `${liveTelemetry.supplyApyPercent.toFixed(2)}%`
                : "Live Pool"}
            </div>
          </div>
        </div>

        <p className="text-sm text-fg-2 leading-relaxed max-w-3xl">{strategy.summary}</p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-y border-line py-5 text-xs font-mono">
          <div>
            <dt className="text-fg-3">Kamino Lending Program</dt>
            <dd className="mt-1 text-fg break-all">{strategy.programAddress}</dd>
          </div>
          <div>
            <dt className="text-fg-3">Kamino Main Market</dt>
            <dd className="mt-1 text-fg break-all">{strategy.marketAddress}</dd>
          </div>
          <div>
            <dt className="text-fg-3">USDC Reserve Account</dt>
            <dd className="mt-1 text-fg break-all">{strategy.reserveAddress}</dd>
          </div>
          <div>
            <dt className="text-fg-3">USDC Liquidity Vault</dt>
            <dd className="mt-1 text-fg break-all">{strategy.liquidityVault}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/app/deposit">
            <GlassButton variant="primary">
              Supply USDC
              <ArrowRight className="w-4 h-4" />
            </GlassButton>
          </Link>
          <a
            href={`https://solscan.io/account/${SOLANA_MAINNET_EXTERNAL.kaminoUsdcReserve.address}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <GlassButton variant="secondary">
              Inspect on Solscan
              <ExternalLink className="w-3.5 h-3.5" />
            </GlassButton>
          </a>
        </div>
      </GlassCard>
    </div>
  );
}
