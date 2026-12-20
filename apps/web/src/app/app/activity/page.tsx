"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { formatUnits } from "@grifum/config";
import { GlassCard, HexDataPill } from "@grifum/ui";
import { AppSubNav } from "@/components/layout/AppSubNav";
import { useGrifumApp } from "@/context/GrifumAppContext";

export default function AppActivityPage() {
  const { activities } = useGrifumApp();

  return (
    <div className="qp-container py-10 lg:py-14">
      <AppSubNav />

      <div className="mb-8">
        <div className="qp-eyebrow">Session Transaction &amp; Signature Log</div>
        <h1 className="mt-1 text-3xl font-medium tracking-tight text-fg">Activity</h1>
      </div>

      <GlassCard>
        {activities.length === 0 ? (
          <p className="text-sm text-fg-2">
            No Solana transactions broadcast in this session yet. Supply USDC or sign a personal
            vault exit to inspect transaction signatures here.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {activities.map((act) => (
              <li
                key={act.id}
                className="py-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-medium text-fg text-sm">{act.label}</div>
                  <div className="text-fg-3 font-mono mt-0.5">
                    {formatUnits(act.amountUsdcRaw, 6)} USDC ·{" "}
                    {new Date(act.timestamp).toLocaleTimeString()}
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <HexDataPill
                    label="Sig"
                    value={act.signature}
                    headChars={8}
                    tailChars={6}
                    href={act.explorerUrl}
                  />
                  <a
                    href={act.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline text-fg"
                  >
                    Solscan
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </div>
  );
}
