"use client";

import { useEffect } from "react";

export default function SiteLanguageControl({ fallback = false }: { fallback?: boolean }) {
  return <div data-site-language={fallback ? "fallback" : "header"} translate="no" suppressHydrationWarning hidden />;
}

export function SiteLanguageRuntime() {
  useEffect(() => {
    // The translator updates text and attributes. Let React claim the server HTML first.
    if (document.head.querySelector("[data-site-language-runtime]")) return;
    const script = document.createElement("script");
    script.type = "module";
    script.src = "/site-language/page-language.mjs";
    script.dataset.siteLanguageRuntime = "";
    document.head.append(script);
  }, []);

  return null;
}
