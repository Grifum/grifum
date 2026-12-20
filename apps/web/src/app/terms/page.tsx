import type { Metadata } from "next";
import { PageHero } from "@/components/editorial/Editorial";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Terms governing access to the Grifum open-source web interface and software.",
};

export default function TermsPage() {
  return (
    <div>
      <PageHero
        eyebrow="Legal · Terms of Use"
        title="Non-custodial open-source software terms."
        lede="Effective December 2026 · grifum.xyz"
      />
      <section className="qp-section">
        <div className="qp-container max-w-3xl space-y-6 text-[15px] leading-relaxed text-fg-2">
          <p>
            Grifum provides an open-source client interface to public programs deployed on Solana
            Mainnet. We never take custody of your Solana private keys, your ML-DSA-44 secret keys,
            or your SPL tokens.
          </p>
          <p>
            By accessing grifum.xyz or executing transactions built with the Grifum SDK, you
            acknowledge that blockchain transactions on Solana are irreversible, that variable
            lending rates on Kamino Main Market are not investment advice or guaranteed yield, and
            that you bear sole responsibility for safeguarding your encrypted key backups and
            complying with applicable laws in your jurisdiction.
          </p>
          <p>
            The software is provided under the MIT License on an as-is basis without warranties of
            merchantability, fitness for a particular purpose, or uninterrupted availability.
          </p>
        </div>
      </section>
    </div>
  );
}
