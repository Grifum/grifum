import React from "react";
import Link from "next/link";
import { GrifumWordmark } from "@grifum/ui";

const COLUMNS: Array<{
  heading: string;
  links: Array<{ href: string; label: string; external?: boolean }>;
}> = [
  {
    heading: "Product",
    links: [
      { href: "/app", label: "Earn App" },
      { href: "/app/deposit", label: "Supply USDC" },
      { href: "/app/withdraw", label: "Withdraw" },
      { href: "/app/security", label: "PQ Keys & Backup" },
      { href: "/token", label: "$GRIFU Token" },
      { href: "/lab", label: "Cryptography Lab" },
    ],
  },
  {
    heading: "Specification",
    links: [
      { href: "/protocol", label: "Protocol" },
      { href: "/security", label: "Security Model" },
      { href: "/transparency", label: "Live Telemetry" },
      { href: "/docs", label: "Documentation & CLI" },
      { href: "/changelog", label: "Changelog" },
      { href: "https://github.com/Grifum/grifum", label: "GitHub Source", external: true },
      { href: "https://x.com/usegrifum", label: "X (@usegrifum)", external: true },
    ],
  },
  {
    heading: "Disclosures",
    links: [
      { href: "/risks", label: "Risk Disclosures" },
      { href: "/terms", label: "Terms of Use" },
      { href: "/privacy", label: "Privacy Policy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="qp-theme-dark bg-ink text-fg border-t border-line">
      <div className="qp-container py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <GrifumWordmark size="sm" />
            <p className="text-sm text-fg-3 max-w-sm leading-relaxed">
              Non-custodial USDC yield on Solana via Kamino Main Market, with personal exit
              vaults authorized by NIST FIPS 204 ML-DSA-44 lattice signatures.
            </p>
            <p className="font-mono text-xs text-fg-3">
              Solana Mainnet · SPL USDC · Kamino KLend · FIPS 204
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {COLUMNS.map((col) => (
              <div key={col.heading} className="space-y-3.5">
                <div className="font-mono text-xs text-fg-3">{col.heading}</div>
                <ul className="space-y-2.5 text-sm">
                  {col.links.map((item) => (
                    <li key={item.href}>
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-fg-2 hover:text-fg transition-colors"
                        >
                          {item.label}
                        </a>
                      ) : (
                        <Link
                          href={item.href}
                          className="text-fg-2 hover:text-fg transition-colors"
                        >
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-fg-3">
          <p>
            Grifum is non-custodial open-source software. Variable Kamino USDC lending yield is
            not guaranteed; smart-contract, oracle, and user key-loss risks apply.
          </p>
          <span className="font-mono shrink-0">MIT License · grifum.xyz</span>
        </div>
      </div>
    </footer>
  );
}
