import { SiteAccountControl } from "@/app/site-account";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { catalogCollectionHref, catalogCollectionModelCount, catalogCollectionOrigin, catalogCollectionSiteMode, catalogCollectionsHref, collectionPageNumber, collectionPageSize, editorialCatalogCollection } from "@/lib/editorial-catalog-collections";
import { editorialCollectionChunk, loadEditorialCollection, type EditorialCollectionCard } from "@/lib/editorial-catalog-source";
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
  const { cards, supplementalCards, excluded } = await loadEditorialCollection(collection);
  const chunk = editorialCollectionChunk(slug, cards, page);
  if (!chunk) notFound();
  return { collection, chunk, supplementalCards, excluded, page, mode, total: cards.length } as const;
}

function itemList(name: string, cards: EditorialCollectionCard[], offset = 0) {
  return {
    "@type": "ItemList",
    name,
    itemListElement: cards.map(({ href, name: productName }, index) => ({
      "@type": "ListItem", position: offset + index + 1, name: productName, url: catalogCollectionOrigin + href,
    })),
  };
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
  const { collection, chunk, supplementalCards, excluded, page, mode, total } = await collectionPageData(props);
  if (excluded.length) console.warn("Editorial catalog collection exclusions", collection.slug, excluded);

  const related = collection.related.flatMap(slug => editorialCatalogCollection(slug, mode) ?? []);
  const sections = collection.sections ?? [];
  const supplemental = page === 1 ? supplementalCards : [];
  const groups = sections.map(({ id, heading }) => ({ id, heading }));
  const visibleGroups = groups.filter(({ id }) => [...chunk.cards, ...supplemental].some(card => card.sectionId === id));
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
      itemList(collection.heading, chunk.cards, (page - 1) * collectionPageSize),
      ...sections.filter(group => group.supplemental).flatMap(({ heading, id }) => {
        const cards = supplemental.filter(card => card.sectionId === id);
        return cards.length ? [itemList(heading, cards)] : [];
      }),
    ],
  };

  return (
    <main className="public-catalog-shell editorial-collection">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll("<", "\\u003c") }} />
      <header className="public-catalog-nav">
        <Link href="/" className="room-design-wordmark">ROOM DESIGN</Link>
        <nav aria-label="Каталог"><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link><SiteAccountControl /></nav>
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
        {visibleGroups.length > 1 && visibleGroups.map(({ id, heading }) => <a key={id} href={`#${id}`}>{heading}</a>)}
        <a href="#collection-guide">Как выбрать</a>
      </div>
      {collection.curated && !!related.length && (
        <nav className="editorial-collection-related" aria-label="Связанные подборки">
          {related.map(topic => <Link key={topic.slug} href={catalogCollectionHref(topic.slug)} prefetch={false}>{topic.heading}</Link>)}
        </nav>
      )}
      <CollectionProductList key={catalogCollectionHref(collection.slug, page)} initial={chunk}
        pageHref={catalogCollectionHref(collection.slug, page)}
        previousHref={page > 1 ? catalogCollectionHref(collection.slug, page - 1) : null}
        heading={collection.productHeading ?? collection.heading} groups={groups} supplemental={supplemental}>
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
            {!collection.curated && related.map(topic => (
              <Link key={topic.slug} href={catalogCollectionHref(topic.slug)}>{topic.heading} <span aria-hidden="true">↗</span></Link>
            ))}
          </div>
        </section>
      </CollectionProductList>
    </main>
  );
}
