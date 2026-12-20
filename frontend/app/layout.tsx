import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ChatWidget from "@/components/ChatWidget";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

const SITE_URL = "https://michaelgroff.info";
const TITLE = "Michael Groff · AWS Sr. Solutions Architect";
const DESCRIPTION =
  "AWS Sr. Solutions Architect at AllCloud. Building serverless, scalable, cost-optimized platforms for SMB to enterprise; serverless-first, IaC everything, security by default.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "AWS Solutions Architect",
    "Sr. Solutions Architect",
    "Cloud Architecture",
    "AWS Certified",
    "Serverless",
    "Infrastructure as Code",
    "AWS CDK",
    "Terraform",
    "Cloud migrations",
    "DoD FedRAMP",
    "Michael Groff",
    "San Antonio",
  ],
  authors: [{ name: "Michael Groff", url: SITE_URL }],
  creator: "Michael Groff",
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: "michaelgroff.info",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Michael Groff · AWS Sr. Solutions Architect",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.png"],
    creator: "@Groffskiii",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/favicon-192.png",
  },
  robots: {
    index: true,
    follow: true,
  },
};

// JSON-LD structured data so Google's knowledge graph can pick this up.
const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Michael Groff",
  url: SITE_URL,
  image: `${SITE_URL}/og-image.png`,
  jobTitle: "Sr. Solutions Architect",
  worksFor: {
    "@type": "Organization",
    name: "AllCloud",
    url: "https://allcloud.io",
  },
  address: {
    "@type": "PostalAddress",
    addressLocality: "San Antonio",
    addressRegion: "TX",
    addressCountry: "US",
  },
  alumniOf: {
    "@type": "EducationalOrganization",
    name: "Texas State University",
    url: "https://www.txstate.edu",
  },
  knowsAbout: [
    "AWS",
    "Cloud Architecture",
    "Serverless",
    "Infrastructure as Code",
    "AWS CDK",
    "Terraform",
    "DevOps",
    "Cloud Migrations",
  ],
  sameAs: [
    "https://www.linkedin.com/in/michael-groff-8b367489",
    "https://github.com/mgroff2",
    "https://twitter.com/Groffskiii",
  ],
  hasCredential: [
    {
      "@type": "EducationalOccupationalCredential",
      name: "AWS Certified Solutions Architect – Professional",
      credentialCategory: "certification",
      recognizedBy: { "@type": "Organization", name: "Amazon Web Services" },
    },
    {
      "@type": "EducationalOccupationalCredential",
      name: "AWS Certified Solutions Architect – Associate",
      credentialCategory: "certification",
      recognizedBy: { "@type": "Organization", name: "Amazon Web Services" },
    },
    {
      "@type": "EducationalOccupationalCredential",
      name: "AWS Certified SysOps Administrator – Associate",
      credentialCategory: "certification",
      recognizedBy: { "@type": "Organization", name: "Amazon Web Services" },
    },
    {
      "@type": "EducationalOccupationalCredential",
      name: "CompTIA Security+",
      credentialCategory: "certification",
      recognizedBy: { "@type": "Organization", name: "CompTIA" },
    },
  ],
};

// Runs before React hydrates; avoids a flash of wrong theme.
const themeInitScript = `(function(){try{var s=localStorage.getItem('theme');var sys=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var resolved=(s==='light'||s==='dark')?s:sys;if(resolved==='dark')document.documentElement.classList.add('dark');}catch(e){}})();`;

// CloudFlare Web Analytics beacon token. Set via the
// NEXT_PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN env var at build time (populated in
// CI from a GitHub Actions repo variable). Safe to emit in HTML — this is a
// public site identifier, not a secret. Empty value disables the tag.
const CLOUDFLARE_ANALYTICS_TOKEN =
  process.env.NEXT_PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN ?? "";

// Plausible Analytics. Both values are public site identifiers, not secrets,
// and both are GitHub Actions *environment*-scoped variables so dev traffic
// doesn't land in the prod site's numbers (same pattern as the CloudFlare
// token above). An empty NEXT_PUBLIC_PLAUSIBLE_SRC disables the tag entirely.
//
// SRC is a full URL rather than a constant because Plausible issues a
// per-site script filename (`/js/pa-XXXXX.js`) that can't be hardcoded here.
// Point it at the first-party path (`/js/pa-XXXXX.js`) to go through the
// CloudFront proxy behaviours in `infrastructure/lib/cv-website-stack.ts`,
// which is what dodges ad blockers; `https://plausible.io/js/pa-XXXXX.js`
// also works and skips the proxy.
//
// DOMAIN is emitted as `data-domain` only when set. The per-site script bakes
// its domain in and ignores the attribute entirely; the classic `script.js`
// snippet requires it. Emitting it conditionally supports both.
const PLAUSIBLE_SRC = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC ?? "";
const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? "";

// Events go to whichever host serves the script, so a proxied script keeps its
// events first-party and a direct one doesn't half-proxy by accident.
const PLAUSIBLE_ENDPOINT = PLAUSIBLE_SRC.startsWith("http")
  ? "https://plausible.io/api/event"
  : "/api/event";

// MUST run before the Plausible script. Two non-obvious reasons, both verified
// by reading the delivered script rather than the docs:
//
//  1. The per-site script does NOT auto-start. Its bootstrap is
//     `window.plausible = window.plausible || {}; plausible.o && S(plausible.o)`,
//     so without a pre-existing `plausible.o` it loads, defines `init`, and
//     tracks precisely nothing. Silently: no console warning, no failed
//     request, an empty dashboard that looks like "no traffic yet".
//  2. The default endpoint is the absolute `https://plausible.io/api/event`,
//     so events bypass the CloudFront proxy even when the script is proxied.
//     That leaves the measurement blockable, which defeats the point.
//
// `domain` is deliberately not passed: the script applies its baked-in value
// last (`Object.assign(defaults, opts, { domain })`), so it cannot be overridden.
//
//  3. Custom events need a queue, and the object form silently drops them.
//     Verified by reading the delivered script: after init it does
//     `window.plausible=m` and drains `window.plausible.q`, so anything fired
//     before the script loads is lost unless a queue already exists. Assigning
//     a plain `{o:{...}}` leaves no `.q`, so an early `plausible("Chat: ...")`
//     would throw on a non-function. The shim below is callable, keeps `.o` for
//     the bootstrap to find, and buffers until the real function replaces it.
const plausibleInitScript = `window.plausible=function(){(window.plausible.q=window.plausible.q||[]).push(arguments)};window.plausible.o={endpoint:${JSON.stringify(
  PLAUSIBLE_ENDPOINT,
)}};`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        {PLAUSIBLE_SRC && (
          <script dangerouslySetInnerHTML={{ __html: plausibleInitScript }} />
        )}
      </head>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans`}>
        <Navigation />
        <main>{children}</main>
        <Footer />
        {/* Outside <main> and fixed-position: the launcher is page furniture,
            not page content, and mounting it here rather than in page.tsx keeps
            it available no matter what is on screen. Self-gates on
            CHAT_ENABLED. */}
        <ChatWidget />
        {CLOUDFLARE_ANALYTICS_TOKEN && (
          <Script
            src="https://static.cloudflareinsights.com/beacon.min.js"
            strategy="afterInteractive"
            data-cf-beacon={`{"token":"${CLOUDFLARE_ANALYTICS_TOKEN}"}`}
          />
        )}
        {PLAUSIBLE_SRC && (
          <Script
            src={PLAUSIBLE_SRC}
            strategy="afterInteractive"
            {...(PLAUSIBLE_DOMAIN ? { "data-domain": PLAUSIBLE_DOMAIN } : {})}
          />
        )}
      </body>
    </html>
  );
}
