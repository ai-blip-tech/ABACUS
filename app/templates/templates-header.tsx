"use client";

import Link from "next/link";

import { SiteAccountControl } from "../site-account";

export default function TemplatesHeader() {
  return (
    <header className="template-site-header">
      <Link className="templates-wordmark room-design-wordmark" href="/">ROOM DESIGN</Link>
      <i aria-hidden="true" />
      <nav aria-label="Навигация по шаблонам">
        <Link href="/templates">Шаблоны</Link>
        <Link href="/#templates">Возможности</Link>
        <Link href="/#как-это-работает">Как это работает</Link>
      </nav>
      <SiteAccountControl guestAction={<Link className="template-header-cta" href="/#новый-проект">Начать проект <span>→</span></Link>} />
    </header>
  );
}
