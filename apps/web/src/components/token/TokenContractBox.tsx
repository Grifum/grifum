"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import {
  TOKEN_TICKER,
  getStaticTokenInfo,
  type ActiveTokenInfo,
} from "@/lib/token";

export interface TokenContractBoxProps {
  slot: "hero" | "utility" | "token" | "docs";
  tone?: "dark" | "light";
}

export function TokenContractBox({ slot, tone = "light" }: TokenContractBoxProps) {
  const [token, setToken] = useState<ActiveTokenInfo | null>(() => getStaticTokenInfo());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.__GRIFUM_STAGE1__?.ca) {
      setToken(window.__GRIFUM_STAGE1__);
    }
  }, []);

  const copyCa = async () => {
    if (!token?.ca) return;
    try {
      await navigator.clipboard?.writeText(token.ca);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  if (slot === "hero") {
    return (
      <div data-stage1="hero" className="mt-5">
        {token ? (
          <div className="inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-xl border border-[#2c3543] bg-[#0c1016]/90 px-3.5 py-2.5 backdrop-blur-md">
            <span className="font-mono text-[11.5px] font-medium text-champagne">
              {token.ticker}
            </span>
            <code className="font-mono text-[12px] text-porcelain break-all">
              {token.ca}
            </code>
            <button
              type="button"
              onClick={copyCa}
              className="inline-flex items-center gap-1 rounded-md border border-[#323c4c] bg-[#141b26] px-2 py-1 text-[11px] font-medium text-silver hover:text-porcelain cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3 text-ok" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy Mint"}
            </button>
            <a
              href={token.buyUrl}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1 rounded-md bg-porcelain px-2.5 py-1 text-[11.5px] font-medium text-ink hover:bg-white"
            >
              {token.buyLabel}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        ) : null}
      </div>
    );
  }

  const isDark = tone === "dark";
  const cardCls = isDark
    ? "rounded-2xl border border-[#29313d] bg-[#0d1118] p-6 text-porcelain"
    : "qp-panel p-6 sm:p-7";

  return (
    <div data-stage1={slot} className={cardCls}>
      {token ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="qp-eyebrow">
              {token.ticker} · Official Solana SPL Token Mint
            </div>
            <div className="font-mono text-[13.5px] font-medium text-fg break-all">
              {token.ca}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={copyCa}
              className="qp-btn-secondary inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied Mint" : "Copy Mint"}
            </button>
            <a
              href={token.buyUrl}
              target="_blank"
              rel="noopener"
              className="qp-btn-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-[13px] font-medium"
            >
              {token.buyLabel}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={token.explorerUrl}
              target="_blank"
              rel="noopener"
              className="qp-btn-secondary inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium"
            >
              Solscan
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="qp-eyebrow">{TOKEN_TICKER} · Solana SPL Ecosystem Token</div>
            <p className="text-[14.5px] text-fg-2">
              {TOKEN_TICKER} mint deployment on Solana Mainnet is announced simultaneously on{" "}
              <Link href="/token" className="qp-link">
                grifum.xyz/token
              </Link>{" "}
              and{" "}
              <a
                href="https://x.com/usegrifum"
                target="_blank"
                rel="noopener noreferrer"
                className="qp-link"
              >
                @usegrifum
              </a>
              . Verify the canonical mint address here before interacting with any liquidity pool.
            </p>
          </div>
          <Link
            href="/token"
            className="qp-btn-secondary inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-4 text-[13px] font-medium"
          >
            Token Architecture
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
