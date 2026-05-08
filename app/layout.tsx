import type { Metadata, Viewport } from "next";
import {
  Geist,
  Geist_Mono,
  JetBrains_Mono,
  Instrument_Serif,
} from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { AnalysisProvider } from "@/context/analysis-context";
import "./fonts.css";
import { ThemeProvider } from "@/context/theme-provider";
import { SessionProvider } from "next-auth/react";
import Script from "next/script";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
});

const siteUrl = "https://codeatlas.dev";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export const metadata: Metadata = {
  // Basic Meta Tags
  title: {
    default: "CodeAtlas | Navigate any codebase in minutes",
    template: "%s | CodeAtlas",
  },
  description:
    "AI-powered onboarding and architecture navigation workspace for developers exploring unfamiliar codebases.",
  applicationName: "CodeAtlas",
  authors: [{ name: "CodeAtlas" }],
  generator: "Next.js",
  keywords: [
    "GitHub",
    "repository analysis",
    "code quality",
    "AI analysis",
    "code review",
    "developer tools",
    "open source",
    "software architecture",
    "dependency analysis",
    "security scanning",
    "code metrics",
    "technical debt",
    "repository insights",
    "GitHub automation",
    "code health",
    "CodeAtlas",
    "codebase navigation",
  ],
  referrer: "origin-when-cross-origin",
  creator: "CodeAtlas",
  publisher: "CodeAtlas",
  category: "Developer Tools",

  // Robots
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // Icons
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    other: [
      {
        rel: "mask-icon",
        url: "/safari-pinned-tab.svg",
        color: "#5bbad5",
      },
    ],
  },

  // Manifest
  manifest: "/site.webmanifest",

  // Open Graph
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "CodeAtlas",
    title: "CodeAtlas - Navigate any codebase in minutes",
    description:
      "AI-powered onboarding and architecture navigation for unfamiliar GitHub repositories.",
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "CodeAtlas - Navigate any codebase in minutes",
        type: "image/png",
      },
    ],
  },

  // Twitter Card
  twitter: {
    card: "summary_large_image",
    title: "CodeAtlas - Navigate any codebase in minutes",
    description:
      "AI-powered onboarding and architecture navigation for unfamiliar GitHub repositories.",
    images: {
      url: `${siteUrl}/og-image.png`,
      alt: "CodeAtlas - Navigate any codebase in minutes",
    },
  },

  // Canonical URL
  alternates: {
    canonical: siteUrl,
  },

  // Apple Web App
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CodeAtlas",
  },

  // Format Detection
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },

  // Other
  other: {
    "msapplication-TileColor": "#0a0a0a",
    "msapplication-config": "/browserconfig.xml",
  },
};

// JSON-LD Structured Data
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "CodeAtlas",
  description:
    "AI-powered onboarding and architecture navigation workspace for developers exploring unfamiliar codebases.",
  url: siteUrl,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  creator: {
    "@type": "Organization",
    name: "CodeAtlas",
  },
  screenshot: `${siteUrl}/og-image.png`,
  featureList: [
    "AI-powered code analysis",
    "Repository structure visualization",
    "Dependency analysis",
    "Security vulnerability detection",
    "Code quality metrics",
    "Actionable engineering insights",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <Script defer src="https://cloud.umami.is/script.js" data-website-id={`${process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID}`}></Script>
      <body
        suppressHydrationWarning
        className={cn(
          geistSans.variable,
          geistMono.variable,
          jetBrainsMono.variable,
          instrumentSerif.variable,
          "antialiased overflow-x-hidden"
        )}
      >
        <Script
          id="json-ld"
          type="application/ld+json"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <SessionProvider>
        <AnalysisProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            {children}
          </ThemeProvider>
        </AnalysisProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
