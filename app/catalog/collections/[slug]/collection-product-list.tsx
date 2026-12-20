"use client";

import ProductFavorite from "@/app/catalog/product-favorite";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { editorialCollectionProductAnchor, type EditorialCollectionSection } from "@/lib/editorial-catalog-collections";
import type { EditorialCollectionCard, EditorialCollectionChunk } from "@/lib/editorial-catalog-source";

type ProductGroup = Pick<EditorialCollectionSection, "id" | "heading">;
type LoadedPage = { href: string; chunk: EditorialCollectionChunk };
type CollectionReturn = { pageHref: string; pages: LoadedPage[]; linkId: string; offset: number };

function restoreProductPosition({ linkId, offset }: CollectionReturn) {
  const link = document.getElementById(linkId);
  if (link) {
    const top = window.scrollY + link.getBoundingClientRect().top - offset;
    link.focus({ preventScroll: true });
    window.scrollTo({ top, behavior: "instant" });
  }
  history.scrollRestoration = "auto";
}

function ProductGrid({ cards, heading, pages, grouped = false, onOpenProduct }: {
  cards: EditorialCollectionCard[];
  heading: string;
  pages: Map<string, string>;
  grouped?: boolean;
  onOpenProduct: (event: MouseEvent<HTMLElement>) => void;
}) {
  const CardHeading = grouped ? "h3" : "h2";
  return (
    <section className="public-product-grid editorial-collection-grid" aria-label={heading} onClickCapture={onOpenProduct}>
      {cards.map(card => {
        const anchor = editorialCollectionProductAnchor(card.id);
        const from = `${pages.get(card.id)}#${encodeURIComponent(anchor)}`;
        const href = `${card.href}?from=${encodeURIComponent(from)}`;
        return (
          <article key={card.id}>
            <ProductFavorite product={card} />
            <a id={`${anchor}-image`} data-collection-product className="public-product-image" href={href}>
              <Image fill src={card.image} alt={card.name} sizes="(max-width: 440px) 90vw, (max-width: 760px) 45vw, (max-width: 1100px) 30vw, 22vw" />
            </a>
            <small>{card.brand}</small>
            <CardHeading><a id={`${anchor}-name`} data-collection-product href={href}>{card.name}</a></CardHeading>
            {card.size && <p>{card.size}</p>}
            {card.detail && <p>{card.detail}</p>}
            <div className="editorial-collection-actions">
              <strong>{card.price > 0 ? `${card.price.toLocaleString("ru-RU")} ₽` : "Уточнить цену и срок"}</strong>
              <a id={anchor} data-collection-product className="public-view-product" href={href} aria-label={`Смотреть модель: ${card.name}`}>Смотреть модель</a>
              <Link className="editorial-collection-try" href={card.tryHref} target="_blank" rel="noopener" prefetch={false}
                aria-label={`Примерить в интерьере: ${card.name}`}>Примерить в интерьере <span aria-hidden="true">↗</span></Link>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function GroupedProducts({ cards, groups, showAnchors = true, pages, onOpenProduct }: {
  cards: EditorialCollectionCard[];
  groups: ProductGroup[];
  showAnchors?: boolean;
  pages: Map<string, string>;
  onOpenProduct: (event: MouseEvent<HTMLElement>) => void;
}) {
  return groups.map(({ id, heading }) => {
    const items = cards.filter(card => card.sectionId === id);
    return items.length ? (
      <section key={id} id={showAnchors ? id : undefined} className="editorial-collection-product-group">
        <h2>{heading}</h2>
        <ProductGrid cards={items} heading={heading} grouped pages={pages} onOpenProduct={onOpenProduct} />
      </section>
    ) : null;
  });
}

export default function CollectionProductList({ initial, pageHref, previousHref, heading, groups, supplemental, children }: {
  initial: EditorialCollectionChunk;
  pageHref: string;
  previousHref: string | null;
  heading: string;
  groups: ProductGroup[];
  supplemental: EditorialCollectionCard[];
  children: ReactNode;
}) {
  const [appended, setAppended] = useState<LoadedPage[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const more = useRef<HTMLAnchorElement>(null);
  const returnPosition = useRef<CollectionReturn | null>(null);
  const nextHref = (appended.at(-1)?.chunk ?? initial).nextHref;

  useEffect(() => {
    function savedPosition(): CollectionReturn | null {
      const saved = history.state?.roomDesignCollectionReturn as CollectionReturn | undefined;
      return saved?.pageHref === pageHref ? saved : null;
    }

    const frame = requestAnimationFrame(() => {
      const saved = savedPosition();
      if (saved) {
        returnPosition.current = saved;
        setAppended(saved.pages);
      }
      setReady(true);
    });

    // A browser may restore the entire document from its back/forward cache.
    let cachedFrame = 0;
    function restoreCachedPage(event: PageTransitionEvent) {
      if (!event.persisted) return;
      const saved = savedPosition();
      if (saved) cachedFrame = requestAnimationFrame(() => restoreProductPosition(saved));
    }
    window.addEventListener("pageshow", restoreCachedPage);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(cachedFrame);
      window.removeEventListener("pageshow", restoreCachedPage);
    };
  }, [pageHref]);

  useLayoutEffect(() => {
    const saved = returnPosition.current;
    if (!ready || !saved) return;
    returnPosition.current = null;
    restoreProductPosition(saved);
  }, [appended, ready]);

  function rememberProduct(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[data-collection-product]");
    if (!link) return;
    const saved: CollectionReturn = { pageHref, pages: appended, linkId: link.id, offset: link.getBoundingClientRect().top };
    try {
      history.replaceState({ ...history.state, roomDesignCollectionReturn: saved }, "");
      history.scrollRestoration = "manual";
    } catch {
      // The product link and its fallback return URL work without history storage.
    }
  }

  useEffect(() => {
    const link = more.current;
    if (!ready || !link || !nextHref || failed || typeof IntersectionObserver !== "function") return;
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
          if (!disposed) setAppended(pages => [...pages, { href: nextHref, chunk }]);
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
  }, [nextHref, failed, ready]);

  const pages = new Map([...initial.cards, ...supplemental].map(card => [card.id, pageHref]));
  const cards = appended.flatMap(({ href, chunk }) => chunk.cards.filter(card => {
    if (pages.has(card.id)) return false;
    pages.set(card.id, href);
    return true;
  }));
  const gridProps = { pages, onOpenProduct: rememberProduct };
  return (
    <>
      {groups.length
        ? <GroupedProducts cards={[...initial.cards, ...supplemental]} groups={groups} {...gridProps} />
        : <ProductGrid cards={initial.cards} heading={heading} {...gridProps} />}
      {children}
      {!!cards.length && (groups.length
        ? <GroupedProducts cards={cards} groups={groups} showAnchors={false} {...gridProps} />
        : <ProductGrid cards={cards} heading="Следующие модели" {...gridProps} />)}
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
