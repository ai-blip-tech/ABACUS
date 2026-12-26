"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { favoriteHeartPath } from "@/public/in-my-room/favorite-heart.mjs";

type FavoriteProduct = { href: string; name: string; image: string; brand?: string; article?: string };
export type CatalogFavoriteEntry = FavoriteProduct & { createdAt: number };
const storageKey = "roomdesign:catalog-favorites:v1";
const empty: CatalogFavoriteEntry[] = [];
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
  return useSyncExternalStore<CatalogFavoriteEntry[] | undefined>(subscribe, snapshot, () => undefined);
}

export function useCatalogFavorites() {
  return useEntries() ?? empty;
}

function writeCatalogFavorites(items: CatalogFavoriteEntry[]) {
  localStorage.setItem(storageKey, JSON.stringify(items));
  notify();
}

export function removeCatalogFavorite(href: string) {
  const id = identity(href);
  writeCatalogFavorites(readCatalogFavorites().filter(item => identity(item.href) !== id));
}

export function restoreCatalogFavorite(item: CatalogFavoriteEntry) {
  const items = readCatalogFavorites();
  if (items.some(entry => identity(entry.href) === identity(item.href))) return;
  writeCatalogFavorites([...items, item].sort((a, b) => b.createdAt - a.createdAt));
}

export function FavoriteHeart({ filled }: { filled: boolean }) {
  return <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" stroke="currentColor"
    fill={filled ? "currentColor" : "none"} strokeWidth="1.5" strokeLinejoin="round">
    <path d={favoriteHeartPath} />
  </svg>;
}

export default function ProductFavorite({ product, detail = false, onRemove }: {
  product: FavoriteProduct; detail?: boolean; onRemove?: () => void;
}) {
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
      if (selected) {
        removeCatalogFavorite(product.href);
        onRemove?.();
      } else {
        const remaining = readCatalogFavorites().filter(item => identity(item.href) !== id);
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
        writeCatalogFavorites(remaining);
      }
      setError(false);
    } catch { setError(true); }
  }

  const label = selected ? "Удалить из избранного" : "Добавить в избранное";
  return <>
    <button className="product-favorite" type="button" title={label} aria-label={label + " — " + product.name}
      disabled={!items} aria-pressed={selected} onClick={toggle}>
      <FavoriteHeart filled={selected} />
    </button>
    {error && <span className="favorite-warning" role="alert">Не удалось обновить избранное. Проверьте доступ к хранилищу браузера.</span>}
  </>;
}
