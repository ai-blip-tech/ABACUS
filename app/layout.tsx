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
  title: "Room Design - создавайте интерьер. Выбирайте мебель и материалы.",
  description: "Визуализируйте мебель в интерьерных проектах с помощью ИИ.",
  openGraph: {
    title: "Room Design - создавайте интерьер. Выбирайте мебель и материалы.",
    description: "Визуализируйте мебель в интерьерных проектах с помощью ИИ.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Room Design - создавайте интерьер. Выбирайте мебель и материалы.",
    description: "Визуализируйте мебель в интерьерных проектах с помощью ИИ.",
  },
  manifest: "/site.webmanifest?v=rd-final-20261120",
  icons: {
    icon: [
      {
        url: "/favicon.svg?v=rd-final-20261120",
        type: "image/svg+xml",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/favicon-dark.svg?v=rd-final-20261120",
        type: "image/svg+xml",
        media: "(prefers-color-scheme: dark)",
      },
      { url: "/favicon.ico?v=rd-final-20261120", sizes: "any" },
      { url: "/favicon-32x32.png?v=rd-final-20261120", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png?v=rd-final-20261120", type: "image/png", sizes: "16x16" },
    ],
    shortcut: "/favicon.ico?v=rd-final-20261120",
    apple: {
      url: "/apple-touch-icon.png?v=rd-final-20261120",
      type: "image/png",
      sizes: "180x180",
    },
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
