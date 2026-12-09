import { SiteAccountControl } from "@/app/site-account";
import type { Metadata } from "next";
import Link from "next/link";
import { caliaItaliaPreviewEnabled } from "@/lib/calia-italia";
import { publicDesignerCards } from "@/lib/public-designers";
import DesignerCard from "../designer-card";
import "./designers.css";

export function generateMetadata(): Metadata {
  return {
    title: "Дизайнеры Room Design",
    description: "Познакомьтесь с авторами мебели и светильников из каталога Room Design и посмотрите их работы.",
    alternates: { canonical: "https://roomdesign.com.ru/designers" },
    ...(caliaItaliaPreviewEnabled() ? { robots: { index: false, follow: false } } : {}),
  };
}

function searchText(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("ru");
}

export default async function DesignersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const search = searchText(query);
  const designers = publicDesignerCards()
    .filter(({ name, originalName, searchAliases = [] }) => searchText([name, originalName, ...searchAliases].join(" ")).includes(search))
    .sort((first, second) => first.name.localeCompare(second.name, "ru"));

  return (
    <main className="rd-designers-page">
      <header className="rd-designers-nav">
        <div className="rd-designers-inner">
          <Link className="room-design-wordmark" href="/" aria-label="Room Design — на главную">ROOM DESIGN</Link>
          <nav aria-label="Главная навигация">
            <Link href="/catalog">Каталог</Link>
            <Link href="/catalog/brands">Все производители</Link>
            <Link href="/designers" aria-current="page">Дизайнеры</Link>
            <Link href="/templates">Шаблоны</Link>
            <Link className="rd-designers-start" href="/#новый-проект">Начать проект</Link>
            <SiteAccountControl />
          </nav>
        </div>
      </header>

      <section className="rd-designers-inner rd-designers-directory" aria-labelledby="designers-title">
        <div className="rd-designers-intro">
          <div>
            <p className="rd-designers-kicker">Люди за предметами</p>
            <h1 id="designers-title">Дизайнеры Room Design</h1>
            <p>Познакомьтесь с авторами предметов из каталога Room Design и посмотрите их работы.</p>
          </div>
          <form className="rd-designers-search" role="search" action="/designers">
            <label htmlFor="designer-search">Имя дизайнера</label>
            <div>
              <input type="search" id="designer-search" name="q" defaultValue={query} maxLength={100} />
              <button type="submit">Найти</button>
            </div>
            {query && <Link href="/designers">Очистить поиск</Link>}
          </form>
        </div>
        {designers.length ? (
          <div className="rd-designers-grid">
            {designers.map(designer => <DesignerCard key={designer.href} designer={designer} heading="h2" />)}
          </div>
        ) : <p className="rd-designers-no-results">Дизайнеры по этому запросу не найдены.</p>}
      </section>
    </main>
  );
}
