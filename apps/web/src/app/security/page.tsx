import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { PageHero, SectionHeader, SpecList } from "@/components/editorial/Editorial";

export const metadata: Metadata = {
  title: "Security Model",
  description:
    "Threat model, cryptographic assumptions, Argon2id + AES-256-GCM local key storage, and explicit non-claims for Grifum on Solana.",
};

export default function SecurityPage() {
  return (
    <div>
      <PageHero
        eyebrow="Security Architecture & Threat Model"
        title="What Grifum protects on Solana, and what remains your responsibility."
        lede="Grifum eliminates admin upgrade keys, pooled vault contagion, and elliptic-curve exit single points of failure, while remaining transparent about smart-contract, Kamino reserve, and local key-loss risks."
        meta={[
          { label: "Vault Custody", value: "Isolated Per-User PDA" },
          { label: "Exit Auth", value: "ML-DSA-44 (128-bit PQ)" },
          { label: "Local Backup KDF", value: "Argon2id + AES-256-GCM" },
          { label: "Admin Pause / Upgrade", value: "None" },
        ]}
      />

      <section className="qp-section border-b border-line">
        <div className="qp-container space-y-10">
          <SectionHeader
            eyebrow="01 · Ed25519 Exposure on Solana"
            title="Every Solana wallet address is already its raw elliptic-curve public key."
            lede="On EVM chains, an address hashes the public key until the first outgoing signature. On Solana, your Base58 address directly encodes all 32 bytes of your Ed25519 public key from day zero. Grifum ensures a compromise or quantum break of that Ed25519 key cannot drain a personal GrifumVault."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="qp-card p-7 space-y-4">
              <div className="inline-flex items-center gap-2 font-mono text-xs text-ok">
                <ShieldCheck className="w-4 h-4" />
                Mitigated Threat Vectors
              </div>
              <ul className="space-y-3 text-sm text-fg-2">
                <li className="flex gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ok shrink-0 mt-0.5" />
                  <span>
                    <strong>Compromised Phantom/Solflare seed:</strong> An attacker holding your
                    Ed25519 fee-payer key cannot forge a 2,420-byte ML-DSA-44 exit signature.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ok shrink-0 mt-0.5" />
                  <span>
                    <strong>Relayer tampering:</strong> Any modification to recipient, minOutput,
                    vault PDA, or reserve invalidates the SHAKE256 challenge polynomial c_tilde.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ok shrink-0 mt-0.5" />
                  <span>
                    <strong>Signature replay across forks or vaults:</strong> Domain tag, cluster ID
                    101, vault PDA, sequential nonce, and Unix deadline are all signed together.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-ok shrink-0 mt-0.5" />
                  <span>
                    <strong>Non-canonical NTT injection:</strong> All 5,120 coefficients inside
                    PkStateAccount are checked strictly against q = 8,380,417 and SHA-256 pinned.
                  </span>
                </li>
              </ul>
            </div>

            <div className="qp-card-warning p-7 space-y-4">
              <div className="inline-flex items-center gap-2 font-mono text-xs text-gold">
                <ShieldAlert className="w-4 h-4" />
                Explicit Residual Risks &amp; Non-Claims
              </div>
              <ul className="space-y-3 text-sm text-fg-2">
                <li>
                  <strong>Lost ML-DSA-44 secret key = permanent vault lock:</strong> Because there
                  is no admin recovery backdoor, losing both your browser backup and your encrypted
                  JSON file permanently locks a personal vault.
                </li>
                <li>
                  <strong>Underlying Kamino &amp; USDC risk:</strong> Yield comes from borrowers on
                  Kamino Main Market, and SPL USDC is issued by Circle. High utilization can
                  temporarily delay withdrawals; oracle or smart-contract bugs can cause loss.
                </li>
                <li>
                  <strong>Direct supply mode uses your wallet key:</strong> Choosing Direct Kamino
                  Supply holds cUSDC in your connected Solana wallet (standard Ed25519 custody) for
                  1-click convenience until you move into a personal ML-DSA-44 vault.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="qp-section">
        <div className="qp-container space-y-10">
          <SectionHeader
            eyebrow="02 · Local Key Hygiene"
            title="Zero plaintext secret keys in localStorage."
          />

          <SpecList
            rows={[
              {
                term: "CSPRNG Entropy",
                detail: "32-byte seed from globalThis.crypto.getRandomValues expanded per FIPS 204 Algorithm 6",
              },
              {
                term: "Backup KDF",
                detail: "Argon2id (t = 3 passes, m = 64 MiB interactive, p = 1) with 16-byte random salt",
              },
              {
                term: "Authenticated Cipher",
                detail: "AES-256-GCM with 96-bit random IV and format/fingerprint AAD binding",
              },
              {
                term: "Device-to-Device Transfer",
                detail: "NIST FIPS 203 ML-KEM-768 encapsulation + HKDF-SHA256 + AES-256-GCM",
              },
              {
                term: "Memory Zeroization",
                detail: "Locking your vault overwrites in-memory secretKey and seed buffers with zeros",
              },
            ]}
          />

          <div className="flex flex-wrap gap-3">
            <Link
              href="/app/security"
              className="qp-btn-primary inline-flex h-11 items-center rounded-lg px-5 text-sm font-medium"
            >
              Manage PQ Keys &amp; Backup
            </Link>
            <Link
              href="/docs"
              className="qp-btn-secondary inline-flex h-11 items-center rounded-lg px-5 text-sm font-medium"
            >
              Standalone Recovery CLI Docs
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
