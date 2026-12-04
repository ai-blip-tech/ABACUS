"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { EditorialCollectionChunk } from "@/lib/editorial-catalog-source";

export default function CollectionProductList({ initial, previousHref, heading }: {
  initial: EditorialCollectionChunk;
  previousHref: string | null;
  heading: string;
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

  const cards = Array.from(new Map([initial, ...appended]
    .flatMap(chunk => chunk.cards).map(card => [card.id, card])).values());
  return (
    <>
      <section className="public-product-grid editorial-collection-grid" aria-label={heading}>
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
