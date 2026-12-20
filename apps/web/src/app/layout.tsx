import type { Metadata } from "next";
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SolanaProviders } from "@/components/providers/SolanaProviders";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ThemedMain } from "@/components/layout/ThemedMain";

const bodySans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal"],
  variable: "--qp-font-body",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal"],
  variable: "--qp-font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://grifum.xyz"),
  title: {
    default: "Grifum · Post-Quantum USDC Yield Vaults on Solana",
    template: "%s · Grifum",
  },
  description:
    "Supply USDC into Kamino Main Market on Solana while protecting personal vault exit authorization with onchain NIST FIPS 204 ML-DSA-44 lattice signatures.",
  openGraph: {
    title: "Grifum · Post-Quantum USDC Yield Vaults on Solana",
    description:
      "Non-custodial Solana USDC yield infrastructure with SBF-native ML-DSA-44 exit verification, encrypted local backups, and standalone CLI recovery.",
    url: "https://grifum.xyz",
    siteName: "Grifum",
    type: "website",
    images: [
      {
        url: "/brand/og-cover.png",
        width: 1200,
        height: 630,
        alt: "Grifum · Post-Quantum USDC Yield Vaults on Solana",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@usegrifum",
    creator: "@usegrifum",
    title: "Grifum · Post-Quantum USDC Yield Vaults on Solana",
    description:
      "Supply USDC into Kamino Main Market on Solana with onchain NIST FIPS 204 ML-DSA-44 vault exit authorization.",
    images: ["/brand/og-cover.png"],
  },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://grifum.xyz/#organization",
      name: "Grifum",
      url: "https://grifum.xyz",
      logo: "https://grifum.xyz/icon.png",
      sameAs: [
        "https://x.com/usegrifum",
        "https://github.com/Grifum",
        "https://github.com/Grifum/grifum",
      ],
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://grifum.xyz/#application",
      name: "Grifum",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, CLI",
      url: "https://grifum.xyz",
      license: "https://opensource.org/licenses/MIT",
      codeRepository: "https://github.com/Grifum/grifum",
      sameAs: [
        "https://github.com/Grifum/grifum",
        "https://x.com/usegrifum",
      ],
      description:
        "Non-custodial Solana USDC yield vaults backed by Kamino Main Market and onchain NIST FIPS 204 ML-DSA-44 lattice signature verification.",
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": "https://github.com/Grifum/grifum",
      name: "Grifum",
      url: "https://github.com/Grifum/grifum",
      codeRepository: "https://github.com/Grifum/grifum",
      version: "0.2.0",
      license: "https://opensource.org/licenses/MIT",
      programmingLanguage: ["Rust", "TypeScript"],
      runtimePlatform: "Solana Mainnet",
      author: { "@id": "https://grifum.xyz/#organization" },
      description:
        "Open-source Solana Anchor SBF vault program, pure FIPS 204 ML-DSA-44 cryptography library, SDK, unhosted CLI, and web client.",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bodySans.variable} ${plexMono.variable}`}>
      <head>
        <link rel="me" href="https://github.com/Grifum/grifum" />
        <link rel="me" href="https://github.com/Grifum" />
        <link rel="me" href="https://x.com/usegrifum" />
        <link
          rel="alternate"
          type="application/atom+xml"
          title="Grifum Releases Atom Feed"
          href="https://grifum.xyz/feed.xml"
        />
        <link
          rel="preload"
          as="image"
          href="/images/hero-landscape.webp"
          imageSrcSet="/images/hero-landscape-mobile.webp 750w, /images/hero-landscape-1440.webp 1440w, /images/hero-landscape.webp 1920w"
          imageSizes="100vw"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <SolanaProviders>
          <SiteHeader />
          <ThemedMain>{children}</ThemedMain>
          <SiteFooter />
        </SolanaProviders>
      </body>
    </html>
  );
}
