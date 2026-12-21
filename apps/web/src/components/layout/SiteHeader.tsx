"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, Wallet, X } from "lucide-react";
import { GrifumWordmark } from "@grifum/ui";
import { useGrifumApp } from "@/context/GrifumAppContext";
import { getStaticTokenInfo, type ActiveTokenInfo } from "@/lib/token";

const NAV_LINKS = [
  { href: "/protocol", label: "Protocol" },
  { href: "/security", label: "Security" },
  { href: "/transparency", label: "Transparency" },
  { href: "/token", label: "$GRIFU" },
  { href: "/lab", label: "Lab" },
  { href: "/docs", label: "Docs" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const isHome = normalizedPath === "/";
  const isApp = normalizedPath === "/app" || normalizedPath.startsWith("/app/");

  const {
    isWalletConnected,
    walletAddress,
    connectedWalletName,
    setConnectModalOpen,
    disconnectSolanaWallet,
  } = useGrifumApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [liveToken, setLiveToken] = useState<ActiveTokenInfo | null>(() => getStaticTokenInfo());

  useEffect(() => {
    if (typeof window !== "undefined" && window.__GRIFUM_STAGE1__?.ca) {
      setLiveToken(window.__GRIFUM_STAGE1__);
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const overHero = isHome && !scrolled && !mobileOpen;

  const headerChrome = overHero
    ? "qp-theme-dark bg-transparent border-transparent"
    : isHome
      ? "qp-theme-dark bg-ink/88 backdrop-blur-md border-b border-line"
      : "qp-theme-light bg-page/92 backdrop-blur-md border-b border-line";

  return (
    <header
      className={`${
        isHome ? "fixed inset-x-0 top-0" : "sticky top-0"
      } z-40 transition-colors duration-200 ${headerChrome}`}
    >
      <div className="qp-container flex h-[68px] items-center justify-between gap-4">
        <div className="flex items-center gap-9">
          <Link href="/" className="flex items-center rounded-md py-1" aria-label="Grifum home">
            <GrifumWordmark size="sm" />
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((link) => {
              const active =
                normalizedPath === link.href || normalizedPath.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[14px] transition-colors ${
                    active ? "text-fg font-medium" : "text-fg-2 hover:text-fg"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <span data-stage1="header-cta" className="hidden sm:inline-flex">
            {liveToken ? (
              <a
                href={liveToken.buyUrl}
                target="_blank"
                rel="noopener"
                className="qp-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium"
              >
                {liveToken.buyLabel}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            ) : null}
          </span>

          {isApp ? (
            isWalletConnected && walletAddress ? (
              <button
                type="button"
                onClick={() => void disconnectSolanaWallet()}
                title={`${connectedWalletName ?? "Solana"} · Click to disconnect`}
                className="qp-btn-secondary inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-mono cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-ok" />
                {walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConnectModalOpen(true)}
                className="qp-btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-[13.5px] font-medium cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                Connect Wallet
              </button>
            )
          ) : (
            <Link
              href="/app"
              className="qp-btn-primary inline-flex h-9 items-center rounded-lg px-4 text-[13.5px] font-medium"
            >
              Earn
            </Link>
          )}

          <button
            type="button"
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-fg-2 hover:text-fg cursor-pointer"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="lg:hidden border-t border-line bg-page">
          <div className="qp-container py-5 flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-[15px] text-fg-2 hover:text-fg"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-3 mt-2 border-t border-line flex items-center gap-3">
              <Link
                href="/app"
                onClick={() => setMobileOpen(false)}
                className="qp-btn-primary inline-flex h-10 flex-1 items-center justify-center rounded-lg px-4 text-sm font-medium"
              >
                Open Earn App
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
