import type { Metadata } from "next";
import { PageHero } from "@/components/editorial/Editorial";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Client-side key generation and privacy practices on grifum.xyz.",
};

export default function PrivacyPage() {
  return (
    <div>
      <PageHero
        eyebrow="Legal · Privacy Policy"
        title="Keys stay on your device."
        lede="Effective December 2026 · grifum.xyz"
      />
      <section className="qp-section">
        <div className="qp-container max-w-3xl space-y-6 text-[15px] leading-relaxed text-fg-2">
          <p>
            ML-DSA-44 key generation, Argon2id passphrase stretching, and AES-256-GCM backup
            encryption execute entirely inside your local browser or CLI runtime. Neither raw seeds
            nor encrypted backup envelopes are transmitted to Grifum servers.
          </p>
          <p>
            When you connect a Solana wallet or load live reserve metrics, your browser communicates
            with Solana Mainnet RPC nodes and Cloudflare edge workers to read public blockchain
            state. Public Solana wallet addresses and signed transactions broadcast to Solana
            Mainnet are permanently visible on the public ledger.
          </p>
        </div>
      </section>
    </div>
  );
}
