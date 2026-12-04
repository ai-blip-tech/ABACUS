import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalogCollectionGroups, catalogCollectionHref, catalogCollectionModelCount, catalogCollectionOrigin, catalogCollectionSiteMode, catalogCollectionsHref, visibleEditorialCollections } from "@/lib/editorial-catalog-collections";
import { loadEditorialCollection } from "@/lib/editorial-catalog-source";

const description = "Тематические подборки мебели и света из каталога Room Design. Сравните модели и примерьте их в интерьере.";

export async function generateMetadata(): Promise<Metadata> {
  const mode = catalogCollectionSiteMode((await headers()).get("host"));
  return {
    title: "Подборки мебели и света | Room Design",
    description,
    alternates: { canonical: catalogCollectionOrigin + catalogCollectionsHref },
    robots: mode === "public" ? undefined : { index: false, follow: false },
  };
}

export default async function CollectionsPage() {
  const mode = catalogCollectionSiteMode((await headers()).get("host"));
  if (mode === "disabled") notFound();
  const entries = await Promise.all(visibleEditorialCollections(mode).map(async collection => ({
    collection, ...await loadEditorialCollection(collection),
  })));
  const published = entries.filter(({ cards, excluded }) => cards.length && (mode === "preview" || !excluded.length));
  if (!published.length) notFound();
  const groups = catalogCollectionGroups.map(group => ({
    ...group, entries: published.filter(({ collection }) => collection.group === group.id),
  })).filter(group => group.entries.length);

  return (
    <main className="public-catalog-shell editorial-collection">
      <header className="public-catalog-nav">
        <Link href="/" className="room-design-wordmark">ROOM DESIGN</Link>
        <nav aria-label="Каталог"><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link></nav>
      </header>
      <nav className="public-product-breadcrumb editorial-collection-breadcrumb" aria-label="Хлебные крошки">
        <Link href="/catalog">Каталог</Link><span aria-hidden="true">›</span><span aria-current="page">Подборки</span>
      </nav>
      <header className="public-brands-hero editorial-collection-intro">
        <h1>Подборки Room Design</h1>
        <div>{description}</div>
      </header>
      <nav className="editorial-directory-jumps" aria-label="Группы подборок">
        {groups.map(({ id, title }) => <a key={id} href={`#${id}`}>{title}</a>)}
      </nav>
      {groups.map(({ id, title, entries }) => (
        <section className="editorial-directory-group" id={id} key={id} aria-labelledby={`group-${id}`}>
          <h2 id={`group-${id}`}>{title}</h2>
          <div className="public-product-grid editorial-collection-grid editorial-collection-directory">
            {entries.map(({ collection, cards }) => {
              const href = catalogCollectionHref(collection.slug);
              return (
                <article key={collection.slug}>
                  <Link className="public-product-image" href={href} prefetch={false} aria-label={collection.heading}>
                    <Image fill src={cards[0].image} alt="" sizes="(max-width: 550px) 90vw, (max-width: 920px) 44vw, 30vw" />
                  </Link>
                  <div className="editorial-directory-card-copy">
                    <small>{catalogCollectionModelCount(cards.length)}</small>
                    <h3><Link href={href} prefetch={false}>{collection.heading}</Link></h3>
                    <p>{collection.description}</p>
                    <Link className="editorial-directory-card-link" href={href} prefetch={false}
                      aria-label={`Смотреть подборку: ${collection.heading}`}>Смотреть подборку <span aria-hidden="true">↗</span></Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
