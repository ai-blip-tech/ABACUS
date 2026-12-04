import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalogCollectionHref, catalogCollectionOrigin, catalogCollectionSiteMode, catalogCollectionsHref, collectionPageNumber, collectionPageSize, editorialCatalogCollection } from "@/lib/editorial-catalog-collections";
import { editorialCollectionChunk, loadEditorialCollection } from "@/lib/editorial-catalog-source";
import CollectionProductList from "./collection-product-list";

type CollectionPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

async function collectionPageData({ params, searchParams }: CollectionPageProps) {
  const [requestHeaders, { slug }, search] = await Promise.all([headers(), params, searchParams]);
  const mode = catalogCollectionSiteMode(requestHeaders.get("host"));
  const collection = editorialCatalogCollection(slug);
  const page = collectionPageNumber(search.page);
  if (!collection || !page || mode === "disabled") notFound();
  const { cards, excluded } = await loadEditorialCollection(collection);
  const chunk = editorialCollectionChunk(slug, cards, page);
  if (!chunk) notFound();
  return { collection, chunk, excluded, page, mode };
}

export async function generateMetadata(props: CollectionPageProps): Promise<Metadata> {
  const { collection, excluded, mode, page } = await collectionPageData(props);
  return {
    title: page === 1 ? collection.title : collection.title.replace(" | Room Design", ` — страница ${page} | Room Design`),
    description: collection.description,
    alternates: { canonical: catalogCollectionOrigin + catalogCollectionHref(collection.slug, page) },
    robots: mode !== "public" || excluded.length ? { index: false, follow: false } : undefined,
  };
}

export default async function CollectionPage(props: CollectionPageProps) {
  const { collection, chunk, excluded, page } = await collectionPageData(props);
  if (excluded.length) console.warn("Editorial catalog collection exclusions", collection.slug, excluded);

  const related = editorialCatalogCollection(collection.related);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Каталог", item: catalogCollectionOrigin + "/catalog" },
          { "@type": "ListItem", position: 2, name: "Подборки", item: catalogCollectionOrigin + catalogCollectionsHref },
          { "@type": "ListItem", position: 3, name: collection.heading, item: catalogCollectionOrigin + catalogCollectionHref(collection.slug, page) },
        ],
      },
      {
        "@type": "ItemList",
        name: collection.heading,
        itemListElement: chunk.cards.map(({ href, name }, index) => ({
          "@type": "ListItem", position: (page - 1) * collectionPageSize + index + 1, name, url: catalogCollectionOrigin + href,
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
        <Link href="/catalog">Каталог</Link><span aria-hidden="true">›</span>
        <Link href={catalogCollectionsHref}>Подборки</Link><span aria-hidden="true">›</span>
        <span aria-current="page">{collection.heading}</span>
      </nav>
      <header className="public-brands-hero editorial-collection-intro">
        <h1>{collection.heading}</h1>
        <div>{collection.intro}</div>
        {collection.assortment && <small>{collection.assortment}</small>}
        <small>Параметры указаны для первого варианта в карточке. На фото могут быть другие отделки.</small>
      </header>
      <CollectionProductList key={catalogCollectionHref(collection.slug, page)} initial={chunk}
        previousHref={page > 1 ? catalogCollectionHref(collection.slug, page - 1) : null} heading={collection.heading} />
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
