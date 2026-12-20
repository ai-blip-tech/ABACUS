"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type FavoriteProduct = { href: string; name: string; image: string; brand?: string; article?: string };
type Entry = FavoriteProduct & { createdAt: number };
const storageKey = "roomdesign:catalog-favorites:v1";
const empty: Entry[] = [];
let raw: string | null = null;
let entries = empty;
const listeners = new Set<() => void>();

// One saved card per product. Keep the selected variant in its return link.
function identity(href: string) {
  return href.split(/[?#]/, 1)[0];
}

export function readCatalogFavorites() {
  const next = localStorage.getItem(storageKey);
  if (next !== raw) {
    const data: unknown = JSON.parse(next || "[]");
    if (!Array.isArray(data)) throw new Error("Invalid favorites");
    entries = data.filter(item => typeof item?.href === "string" &&
      /^\/catalog\/products\/[a-z0-9-]+\/[^/?#]+(?:\?[^#]*)?$/i.test(item.href) &&
      typeof item.name === "string" && typeof item.image === "string" &&
      (item.brand == null || typeof item.brand === "string") &&
      (item.article == null || typeof item.article === "string"));
    raw = next;
  }
  return entries;
}

function snapshot() {
  try { return readCatalogFavorites(); } catch { return empty; }
}
function notify() { listeners.forEach(listener => listener()); }
function changed(e: StorageEvent) { if (!e.key || e.key === storageKey) notify(); }
function subscribe(listener: () => void) {
  if (!listeners.size) {
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", notify);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", notify);
    }
  };
}

function useEntries() {
  return useSyncExternalStore<Entry[] | undefined>(subscribe, snapshot, () => undefined);
}

export function useCatalogFavorites() {
  return useEntries() ?? empty;
}

export default function ProductFavorite({ product, detail = false }: { product: FavoriteProduct; detail?: boolean }) {
  const id = identity(product.href);
  const items = useEntries();
  const selected = items?.some(item => identity(item.href) === id) ?? false;
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(false), 4000);
    return () => window.clearTimeout(timer);
  }, [error]);

  function toggle() {
    try {
      const remaining = readCatalogFavorites().filter(item => identity(item.href) !== id);
      if (!selected) {
        const { name, image, brand, article } = product;
        const url = new URL(product.href, location.origin);
        if (detail) {
          const params = new URLSearchParams(location.search);
          for (const key of ["variant", "finishes", "fabric"]) {
            const value = params.get(key);
            if (value) url.searchParams.set(key, value);
          }
        }
        url.searchParams.delete("from");
        remaining.unshift({ href: url.pathname + url.search, name, image, brand, article, createdAt: Date.now() });
      }
      localStorage.setItem(storageKey, JSON.stringify(remaining));
      setError(false);
      notify();
    } catch { setError(true); }
  }

  const label = selected ? "Удалить из избранного" : "Добавить в избранное";
  return <>
    <button className="product-favorite" type="button" title={label} aria-label={label + " — " + product.name}
      disabled={!items} aria-pressed={selected} onClick={toggle}>
      <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" stroke="currentColor"
        fill={selected ? "currentColor" : "none"} strokeWidth="1.5" strokeLinejoin="round">
        <path d="M12 21 3.8 13a5.3 5.3 0 0 1 7.5-7.5l.7.7.7-.7a5.3 5.3 0 0 1 7.5 7.5Z"/>
      </svg>
    </button>
    {error && <span className="favorite-warning" role="alert">Не удалось обновить избранное. Проверьте доступ к хранилищу браузера.</span>}
  </>;
}
