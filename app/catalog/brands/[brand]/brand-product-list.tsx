"use client";

import ProductFavorite from "@/app/catalog/product-favorite";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import type { BrandCard, BrandChunk } from "@/lib/public-brand-catalog";

const storageKey = "roomdesign:brand-catalog-return";
type ReturnPosition = { productId: string; offset: number; scrollTop: number };
type ReturnState = {
  listUrl: string;
  expiresAt: number;
  appended: BrandChunk[];
  position: ReturnPosition;
};

function BrandProductCard({ product, listUrl }: { product: BrandCard; listUrl: string }) {
  const href = `${product.href}${product.href.includes("?") ? "&" : "?"}from=${encodeURIComponent(listUrl)}`;
  const [unusableImage, setUnusableImage] = useState<string>();
  const editorial = product.editorial?.image === unusableImage ? undefined : product.editorial;
  if (editorial) {
    return (
      <article className="brand-product-card brand-editorial-card" id={`product-${encodeURIComponent(product.id)}`}>
        <ProductFavorite product={product} />
        <Link className="brand-editorial-image" data-full-frame={editorial.fullFrame} data-portrait={editorial.image.endsWith("/editorial-portrait.webp") || undefined} href={href} prefetch={false}>
          <img
            src={editorial.image}
            style={editorial.positionY === undefined ? undefined : { objectPosition: `50% ${editorial.positionY}%` }}
            alt={`${product.name} в интерьере`}
            loading="lazy"
            decoding="async"
            onError={() => setUnusableImage(editorial.image)}
            onLoad={event => {
              const { naturalWidth, naturalHeight } = event.currentTarget;
              const usableSize = editorial.fullFrame
                ? Math.max(naturalWidth, naturalHeight) >= 1000 && Math.min(naturalWidth, naturalHeight) >= 600
                : naturalWidth >= 1000 && naturalHeight >= 600;
              if (!usableSize) setUnusableImage(editorial.image);
            }}
          />
        </Link>
        <div className="brand-editorial-copy">
          <p className="brand-kicker">{editorial.byline}</p>
          <h3><Link href={href} prefetch={false}>{editorial.heading}</Link></h3>
          {editorial.description && <p className="brand-editorial-description">{editorial.description}</p>}
          <strong className={product.priceOnRequest ? "brand-in-stock" : undefined}>{product.price}</strong>
          <Link className="brand-view" href={href} prefetch={false} aria-label={`Выбрать ${product.name}`}>Выбрать <span aria-hidden="true">↗</span></Link>
        </div>
      </article>
    );
  }
  return (
    <article className="brand-product-card" id={`product-${encodeURIComponent(product.id)}`}>
      <ProductFavorite product={product} />
      <Link className="brand-product-image" href={href} prefetch={false}>
        {product.image ? <img src={product.image} alt={product.name} loading="lazy" /> : <span>{product.name}</span>}
      </Link>
      {!product.hideStock && <p className={`brand-stock ${product.available ? "brand-in-stock" : ""}`}>{product.available ? "В наличии" : "Под заказ"}</p>}
      {product.type && <p className="brand-product-category">{product.type}</p>}
      <h3><Link href={href} prefetch={false}>{product.name}</Link></h3>
      {product.dimensions && <p className="brand-product-dimensions">{product.dimensions}</p>}
      {product.article && <p className="brand-product-article">Арт. {product.article}</p>}
      <strong className={product.priceOnRequest ? "brand-in-stock" : undefined}>{product.price}</strong>
      <Link className="brand-view" href={href} prefetch={false} aria-label={`Посмотреть товар ${product.name} ${product.article}`}>
        Посмотреть <span aria-hidden="true">↗</span>
      </Link>
    </article>
  );
}

export default function BrandProductList({ initial, listUrl, startUrl }: {
  initial: BrandChunk;
  listUrl: string;
  startUrl: string;
}) {
  const [appended, setAppended] = useState<BrandChunk[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const more = useRef<HTMLAnchorElement>(null);
  const returnPosition = useRef<ReturnPosition | null>(null);
  const nextHref = (appended.at(-1) ?? initial).nextHref;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as ReturnState | null;
        if (saved?.listUrl === listUrl) {
          sessionStorage.removeItem(storageKey);
          if (saved.expiresAt > Date.now()) {
            returnPosition.current = saved.position;
            setAppended(saved.appended);
          }
        }
      } catch {
        // The storefront still works when storage is unavailable.
      }
      setReady(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      const pending = request.current;
      request.current = null;
      pending?.abort();
    };
  }, [listUrl]);

  useLayoutEffect(() => {
    const position = returnPosition.current;
    if (!ready || !position) return;
    returnPosition.current = null;
    const item = document.getElementById(position.productId);
    const top = item ? window.scrollY + item.getBoundingClientRect().top - position.offset : position.scrollTop;
    window.scrollTo({ top, behavior: "instant" });
  }, [appended, ready]);

  function rememberProduct(event: MouseEvent<HTMLDivElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const link = event.target instanceof Element && event.target.closest('a[href^="/catalog/products/"]');
    const card = link && link.closest<HTMLElement>(".brand-product-card");
    if (!card) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        listUrl,
        expiresAt: Date.now() + 30 * 60 * 1000,
        appended,
        position: { productId: card.id, offset: card.getBoundingClientRect().top, scrollTop: window.scrollY },
      } satisfies ReturnState));
    } catch {
      // Product navigation does not depend on storage.
    }
  }

  const loadMore = useCallback(async () => {
    if (!nextHref || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const url = new URL(nextHref, location.origin);
      url.pathname += "/items";
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("More products are unavailable");
      const chunk: BrandChunk = await response.json();
      if (controller.signal.aborted) return;
      setAppended(pages => [...pages, chunk]);
      setFailed(false);
    } catch {
      if (request.current === controller) setFailed(true);
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }, [nextHref]);

  useEffect(() => {
    const link = more.current;
    if (!ready || !link || failed || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void loadMore();
    });
    observer.observe(link);
    return () => observer.disconnect();
  }, [failed, loadMore, ready]);

  const products = Array.from(new Map(
    [initial, ...appended].flatMap(chunk => chunk.products).map(product => [product.href, product]),
  ).values());
  return (
    <>
      {products.length ? (
        <div className="brand-products" onClickCapture={rememberProduct}>
          {products.map(product => <BrandProductCard key={product.href} product={product} listUrl={listUrl} />)}
        </div>
      ) : <p className="brand-empty">По вашему запросу ничего не найдено.</p>}
      {(nextHref || startUrl !== listUrl) && (
        <div className="brand-more">
          {failed && <p role="status">Не удалось загрузить товары. Нажмите «Показать ещё», чтобы повторить.</p>}
          {nextHref && (
            <a ref={more} className="brand-view" href={nextHref} aria-busy={loading} onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              void loadMore();
            }}>{loading ? "Загружаем товары…" : "Показать ещё"}</a>
          )}
          {startUrl !== listUrl && <Link href={`${startUrl}#brand-catalog`}>К началу каталога</Link>}
        </div>
      )}
    </>
  );
}
