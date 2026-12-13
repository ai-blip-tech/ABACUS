import type { ReactNode } from "react";
import Link from "next/link";
import { SiteAccountControl } from "./site-account";

type SiteSection = "tools" | "brands" | "designers";

export default function SiteNavigation({ section, account = <SiteAccountControl />, homepage = false }: {
  section?: SiteSection;
  account?: ReactNode;
  homepage?: boolean;
}) {
  return (
    <header className="site-navigation">
      {homepage ? <span className="home-masthead-caption">INTERIORS &amp; OBJECTS</span> : (
        <Link className="site-navigation-wordmark" href="/" aria-label="Room Design — на главную">ROOMDESIGN</Link>
      )}
      <nav aria-label="Главная навигация">
        <Link href="/catalog" className="site-navigation-catalog">Каталог</Link>
        <Link href="/templates" aria-current={section === "tools" ? true : undefined}>AI-инструменты</Link>
        <Link href="/catalog/brands" aria-current={section === "brands" ? true : undefined}>Бренды</Link>
        <Link href="/designers" aria-current={section === "designers" ? true : undefined}>Дизайнеры</Link>
      </nav>
      <div className="site-navigation-account">{account}</div>
    </header>
  );
}
