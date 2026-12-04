"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EditorialCollectionSection } from "@/lib/editorial-catalog-collections";
import type { EditorialCollectionCard, EditorialCollectionChunk } from "@/lib/editorial-catalog-source";

type ProductGroup = Pick<EditorialCollectionSection, "id" | "heading">;

function ProductGrid({ cards, heading, grouped = false }: {
  cards: EditorialCollectionCard[];
  heading: string;
  grouped?: boolean;
}) {
  const CardHeading = grouped ? "h3" : "h2";
  return (
    <section className="public-product-grid editorial-collection-grid" aria-label={heading}>
      {cards.map(card => (
        <article key={card.id}>
          <Link className="public-product-image" href={card.href} prefetch={false}>
            <Image fill src={card.image} alt={card.name} sizes="(max-width: 440px) 90vw, (max-width: 760px) 45vw, (max-width: 1100px) 30vw, 22vw" />
          </Link>
          <small>{card.brand}</small>
          <CardHeading><Link href={card.href} prefetch={false}>{card.name}</Link></CardHeading>
          {card.size && <p>{card.size}</p>}
          {card.detail && <p>{card.detail}</p>}
          <div className="editorial-collection-actions">
            <strong>{card.price > 0 ? `${card.price.toLocaleString("ru-RU")} ₽` : "Уточнить цену и срок"}</strong>
            <Link className="public-view-product" href={card.href} prefetch={false} aria-label={`Смотреть модель: ${card.name}`}>Смотреть модель</Link>
            <Link className="editorial-collection-try" href={card.tryHref} target="_blank" rel="noopener" prefetch={false}
              aria-label={`Примерить в интерьере: ${card.name}`}>Примерить в интерьере <span aria-hidden="true">↗</span></Link>
          </div>
        </article>
      ))}
    </section>
  );
}

function GroupedProducts({ cards, groups, showAnchors = true }: {
  cards: EditorialCollectionCard[];
  groups: ProductGroup[];
  showAnchors?: boolean;
}) {
  return groups.map(({ id, heading }) => {
    const items = cards.filter(card => card.sectionId === id);
    return items.length ? (
      <section key={id} id={showAnchors ? id : undefined} className="editorial-collection-product-group">
        <h2>{heading}</h2>
        <ProductGrid cards={items} heading={heading} grouped />
      </section>
    ) : null;
  });
}

export default function CollectionProductList({ initial, previousHref, heading, groups, supplemental, children }: {
  initial: EditorialCollectionChunk;
  previousHref: string | null;
  heading: string;
  groups: ProductGroup[];
  supplemental: EditorialCollectionCard[];
  children: ReactNode;
}) {
  const [appended, setAppended] = useState<EditorialCollectionChunk[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const more = useRef<HTMLAnchorElement>(null);
  const nextHref = (appended.at(-1) ?? initial).nextHref;

  useEffect(() => {
    const link = more.current;
    if (!link || !nextHref || failed || typeof IntersectionObserver !== "function") return;
    const controller = new AbortController();
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      setLoading(true);
      timer = setTimeout(() => controller.abort(), 15_000);
      const url = new URL(nextHref, location.origin);
      url.pathname += "/items";
      void fetch(url, { signal: controller.signal })
        .then(async response => {
          if (!response.ok) throw new Error("Collection page unavailable");
          const chunk: EditorialCollectionChunk = await response.json();
          if (!disposed) setAppended(chunks => [...chunks, chunk]);
        })
        .catch(() => { if (!disposed) setFailed(true); })
        .finally(() => {
          clearTimeout(timer);
          if (!disposed) setLoading(false);
        });
    });
    observer.observe(link);
    return () => {
      disposed = true;
      clearTimeout(timer);
      observer.disconnect();
      controller.abort();
    };
  }, [nextHref, failed]);

  const initialIds = new Set(initial.cards.map(card => card.id));
  const cards = Array.from(new Map(appended.flatMap(chunk => chunk.cards)
    .filter(card => !initialIds.has(card.id)).map(card => [card.id, card])).values());
  return (
    <>
      {groups.length
        ? <GroupedProducts cards={[...initial.cards, ...supplemental]} groups={groups} />
        : <ProductGrid cards={initial.cards} heading={heading} />}
      {children}
      {!!cards.length && (groups.length
        ? <GroupedProducts cards={cards} groups={groups} showAnchors={false} />
        : <ProductGrid cards={cards} heading="Следующие модели" />)}
      {(previousHref || nextHref) && (
        <nav className="editorial-collection-pages" aria-label="Страницы подборки">
          {previousHref && <a href={previousHref}>Предыдущие товары</a>}
          <span role="status">{loading ? "Загружаем товары…" : failed ? "Следующие товары можно открыть по ссылке." : ""}</span>
          {nextHref && <a ref={more} href={nextHref}>Следующие товары</a>}
        </nav>
      )}
    </>
  );
}
