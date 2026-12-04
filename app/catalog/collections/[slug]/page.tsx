import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { catalogCollectionHref, catalogCollectionModelCount, catalogCollectionOrigin, catalogCollectionSiteMode, catalogCollectionsHref, collectionPageNumber, collectionPageSize, editorialCatalogCollection } from "@/lib/editorial-catalog-collections";
import { editorialCollectionChunk, loadEditorialCollection } from "@/lib/editorial-catalog-source";
import CollectionProductList from "./collection-product-list";

type CollectionPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

async function collectionPageData({ params, searchParams }: CollectionPageProps) {
  const [requestHeaders, { slug }, search] = await Promise.all([headers(), params, searchParams]);
  const mode = catalogCollectionSiteMode(requestHeaders.get("host"));
  const collection = editorialCatalogCollection(slug, mode);
  const page = collectionPageNumber(search.page);
  if (!collection || !page || mode === "disabled") notFound();
  if (search.page === "1") permanentRedirect(catalogCollectionHref(slug));
  const { cards, excluded } = await loadEditorialCollection(collection);
  const chunk = editorialCollectionChunk(slug, cards, page);
  if (!chunk) notFound();
  return { collection, chunk, excluded, page, mode, total: cards.length } as const;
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
  const { collection, chunk, excluded, page, mode, total } = await collectionPageData(props);
  if (excluded.length) console.warn("Editorial catalog collection exclusions", collection.slug, excluded);

  const related = editorialCatalogCollection(collection.related, mode);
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
      <div className="editorial-collection-summary">
        {collection.productHeading && <h2>{collection.productHeading}</h2>}
        <span>{catalogCollectionModelCount(total)}</span>
        <a href="#collection-guide">Как выбрать</a>
      </div>
      <CollectionProductList key={catalogCollectionHref(collection.slug, page)} initial={chunk}
        previousHref={page > 1 ? catalogCollectionHref(collection.slug, page - 1) : null} heading={collection.productHeading ?? collection.heading}>
        <section id="collection-guide" className="editorial-collection-guide" aria-labelledby="collection-guide-title">
          <h2 id="collection-guide-title">Как выбрать</h2>
          <div className="editorial-collection-answers">
            {collection.guide.map(({ question, answer, link }) => (
              <div key={question}>
                <h3>{question}</h3>
                <p>{answer}</p>
                {link && <Link href={link.href} prefetch={false}>{link.label}</Link>}
              </div>
            ))}
          </div>
          <div className="editorial-collection-guide-links">
            {collection.guideLink && <Link href={collection.guideLink.href}>{collection.guideLink.label} <span aria-hidden="true">↗</span></Link>}
            {related && <Link href={catalogCollectionHref(related.slug)}>{related.heading} <span aria-hidden="true">↗</span></Link>}
          </div>
        </section>
      </CollectionProductList>
    </main>
  );
}
