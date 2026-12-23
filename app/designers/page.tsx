import { noIndex, publicPageMetadata } from "@/lib/public-seo";
import SiteNavigation from "@/app/site-navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { caliaItaliaPreviewEnabled } from "@/lib/calia-italia";
import { publicDesignerCards } from "@/lib/public-designers";
import DesignerCard from "../designer-card";
import "./designers.css";

export function generateMetadata(): Metadata {
  return publicPageMetadata({
    path: "/designers",
    title: "Дизайнеры мебели и освещения | Room Design",
    description: "Познакомьтесь с авторами мебели и светильников из каталога Room Design. Узнайте, с какими фабриками они работают, и посмотрите их работы.",
    image: "/images/room-design/magazine/arco.webp",
    robots: caliaItaliaPreviewEnabled() ? noIndex : undefined,
  });
}

function searchText(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("ru");
}

export default async function DesignersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const search = searchText(query);
  const designers = publicDesignerCards()
    .filter(({ name, brand, originalName, searchAliases = [] }) => searchText([name, brand, originalName, ...searchAliases].join(" ")).includes(search))
    .sort((first, second) => first.name.localeCompare(second.name, "ru"));

  return (
    <main className="rd-designers-page">
      <SiteNavigation section="designers" />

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
