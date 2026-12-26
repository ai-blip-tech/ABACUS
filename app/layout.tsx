import { noIndex, publicOrigin } from "@/lib/public-seo";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import EmbeddedStageChrome from "./embedded-stage-chrome";
import SitewideIt from "./sitewide-it";
import SiteLanguageControl, { SiteLanguageRuntime } from "./site-language-control";
import { SiteAccountProvider } from "./site-account";
import "./globals.css";
import "./concept-d.css";
import "./home-override.css";
import "./create-project.css";
import "./account-dashboard-concept-d.css";
import "./studio-preview-iteration.css";
import "./unified-studio-preview.css";
import "./project-menu-preview.css";
import "./it-orb.css";
import "./templates-foundation.css";
import "./templates-home-v2.css";
import "./wordmark.css";
import "./account-dropdown.css";
import "./site-account.css";
import "./site-navigation.css";
import "../public/in-my-room/favorite-heart.css";
import "./product-favorite.css";
import "../public/in-my-room/language-picker.css";
import "../public/site-language/site-language.css";

const cormorantGaramond = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/cormorant-garamond-500.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-cormorant-garamond",
  display: "swap",
  fallback: ["Georgia", "Times New Roman"],
});

const manrope = localFont({
  src: [
    { path: "./fonts/manrope-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/manrope-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/manrope-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-manrope",
  display: "swap",
  fallback: ["Helvetica Neue", "Arial"],
});

export const metadata: Metadata = {
  metadataBase: new URL(publicOrigin),
  title: "Room Design",
  robots: noIndex,
  manifest: "/site.webmanifest",
  icons: {
    icon: { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
    apple: { url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className={`${cormorantGaramond.variable} ${manrope.variable} antialiased`}>
        <EmbeddedStageChrome/>
        <SiteAccountProvider>{children}</SiteAccountProvider>
        <Suspense fallback={null}><SitewideIt/></Suspense>
        <SiteLanguageControl fallback />
        <SiteLanguageRuntime />
      </body>
    </html>
  );
}
