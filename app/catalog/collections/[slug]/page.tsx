import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalogCollectionHref, catalogCollectionOrigin, catalogCollectionSiteMode, editorialCatalogCollection } from "@/lib/editorial-catalog-collections";
import { loadEditorialCollection } from "@/lib/editorial-catalog-source";

type CollectionPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  const mode = catalogCollectionSiteMode((await headers()).get("host"));
  const collection = editorialCatalogCollection((await params).slug);
  if (!collection || mode === "disabled") return {};
  const { excluded } = await loadEditorialCollection(collection);
  return {
    title: collection.title,
    description: collection.description,
    alternates: { canonical: catalogCollectionOrigin + catalogCollectionHref(collection.slug) },
    robots: mode !== "public" || excluded.length ? { index: false, follow: false } : undefined,
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const mode = catalogCollectionSiteMode((await headers()).get("host"));
  const collection = editorialCatalogCollection((await params).slug);
  if (!collection || mode === "disabled") notFound();

  const { cards, excluded } = await loadEditorialCollection(collection);
  if (excluded.length) console.warn("Editorial catalog collection exclusions", collection.slug, excluded);
  if (!cards.length) notFound();

  const related = editorialCatalogCollection(collection.related);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Каталог", item: catalogCollectionOrigin + "/catalog" },
          { "@type": "ListItem", position: 2, name: collection.heading, item: catalogCollectionOrigin + catalogCollectionHref(collection.slug) },
        ],
      },
      {
        "@type": "ItemList",
        name: collection.heading,
        itemListElement: cards.map(({ href, name }, index) => ({
          "@type": "ListItem", position: index + 1, name, url: catalogCollectionOrigin + href,
        })),
      },
    ],
  };

  return (
    <main className="public-catalog-shell editorial-collection">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll("<", "\\u003c") }} />
      <header className="public-catalog-nav">
        <Link href="/" className="room-design-wordmark">ROOM DESIGN</Link>
        <nav aria-label="Каталог"><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link></nav>
      </header>
      <nav className="public-product-breadcrumb editorial-collection-breadcrumb" aria-label="Хлебные крошки">
        <Link href="/catalog">Каталог</Link><span aria-hidden="true">›</span><span aria-current="page">{collection.heading}</span>
      </nav>
      <header className="public-brands-hero editorial-collection-intro">
        <h1>{collection.heading}</h1>
        <div>{collection.intro}</div>
        {collection.assortment && <small>{collection.assortment}</small>}
        <small>Параметры указаны для первого варианта в карточке. На фото могут быть другие отделки.</small>
      </header>
      <section className="public-product-grid editorial-collection-grid" aria-label={collection.heading}>
        {cards.map(card => (
          <article key={card.id}>
            <Link className="public-product-image" href={card.href} prefetch={false}>
              <Image fill src={card.image} alt={card.name} sizes="(max-width: 440px) 90vw, (max-width: 760px) 45vw, (max-width: 1100px) 30vw, 22vw" />
            </Link>
            <small>{card.brand}</small>
            <h2><Link href={card.href} prefetch={false}>{card.name}</Link></h2>
            {card.size && <p>{card.size}</p>}
            {card.detail && <p>{card.detail}</p>}
            <div className="editorial-collection-actions">
              <strong>{card.price > 0 ? `${card.price.toLocaleString("ru-RU")} ₽` : "Цену и срок уточним по запросу"}</strong>
              <Link className="public-view-product" href={card.href} prefetch={false} aria-label={`Смотреть модель: ${card.name}`}>Смотреть модель</Link>
              <Link className="editorial-collection-try" href={card.tryHref} target="_blank" rel="noopener" prefetch={false}
                aria-label={`Примерить в интерьере: ${card.name}`}>Примерить в интерьере <span aria-hidden="true">↗</span></Link>
            </div>
          </article>
        ))}
      </section>
      <section className="editorial-collection-guide" aria-labelledby="collection-guide">
        <h2 id="collection-guide">Как выбрать</h2>
        {collection.guide.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        <div className="editorial-collection-guide-links">
          {collection.guideLink && <Link href={collection.guideLink.href}>{collection.guideLink.label} <span aria-hidden="true">↗</span></Link>}
          {related && <Link href={catalogCollectionHref(related.slug)}>{related.heading} <span aria-hidden="true">↗</span></Link>}
        </div>
      </section>
    </main>
  );
}
