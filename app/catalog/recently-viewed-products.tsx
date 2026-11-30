"use client";

import { useEffect, useSyncExternalStore } from "react";
import CatalogProductShelf, { type ShelfProduct } from "./catalog-product-shelf";

const storageKey = "roomdesign:recently-viewed-products";
const changed = "roomdesign:recently-viewed-products-changed";
const historySize = 9;

function readStorage() {
  try { return localStorage.getItem(storageKey); } catch { return null; }
}

function readProducts(snapshot: string | null): ShelfProduct[] {
  if (!snapshot) return [];
  try {
    const saved: unknown = JSON.parse(snapshot);
    if (!Array.isArray(saved)) return [];
    return saved.filter((product): product is ShelfProduct =>
      typeof product?.href === "string" && /^\/catalog\/products\/[a-z0-9-]+\/[\w.%!~*'()-]+$/i.test(product.href) &&
      typeof product.name === "string" &&
      typeof product.image === "string" && /^((?!\/\/)\/|https?:\/\/)/i.test(product.image) &&
      typeof product.brand === "string" && typeof product.article === "string",
    ).slice(0, historySize);
  } catch { return []; }
}

function subscribe(callback: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) callback();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changed, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changed, callback);
  };
}

export default function RecentlyViewedProducts({ current }: { current: ShelfProduct }) {
  const snapshot = useSyncExternalStore(subscribe, readStorage, () => null);
  const previous = readProducts(snapshot).filter(product => product.href !== current.href).slice(0, historySize - 1);

  useEffect(() => {
    const stored = readStorage();
    const next = JSON.stringify([current, ...readProducts(stored).filter(product => product.href !== current.href)].slice(0, historySize));
    try {
      if (next === stored) return;
      localStorage.setItem(storageKey, next);
      window.dispatchEvent(new Event(changed));
    } catch {
      // Product navigation is available when browser storage is disabled.
    }
  }, [current]);

  return <CatalogProductShelf id="recently-viewed-products" title="Недавно просмотренные товары" products={previous} />;
}
