import { priceCopenhagenCards } from "./copenhagen-prices.ts";
import { normalizeCarpetProduct } from "./bm-home.ts";
import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { loadCattelanCatalog } from "./cattelan-italia-source.ts";
import { loadWendelboCatalog } from "./wendelbo-source.ts";
import { loadGiovannettiCatalog } from "./giovannetti-source.ts";
import { loadCaliaItaliaCatalog } from "./calia-italia-source.ts";
import { loadSaloniCatalog } from "./saloni-source.ts";
import { matchesCatalogType } from "./catalog-filter.ts";
import { FURNITURE_CATALOG_SOURCES, loadFurnitureCatalog, type FurnitureCatalogProduct, type FurnitureCatalogSource } from "./furniture-catalog.ts";
import { furnitureCatalogNavigation } from "./furniture-catalog-navigation.ts";
import { compareCatalogPriceAvailability, furnitureCatalogPageSize } from "./furniture-catalog-options.ts";
import { applyPreviewCatalogRetail } from "./preview-catalog-retail.ts";
import { mixCatalogBrands } from "./catalog-brand-order.ts";
import { mergeFugaCatalogCards } from "./fuga-catalog-groups.ts";
import { applyFugaCatalogPrices } from "./fuga-catalog-price.ts";
import { laudarteCatalogEnabled } from "./laudarte-catalog.ts";
import { lumenCatalogEnabled } from "./lumen-center-catalog.ts";
import { naturedesignCatalogEnabled } from "./naturedesign.ts";
import { publicBrandSlug } from "./public-catalog.ts";
import { catalogProductHasPhoto, type StudioCatalogProduct } from "./studio-catalog.ts";
import { unitedAlabasterCatalogEnabled } from "./united-alabaster-catalog.ts";

const refreshInterval = 30 * 60_000;
const retryDelay = 5 * 60_000;
const feedSources = FURNITURE_CATALOG_SOURCES.map(({ id }) => id);
type FeedSource = typeof feedSources[number];
type Snapshot = {
  updatedAt: number;
  visibility: string;
  products: FurnitureCatalogProduct[];
  unavailableSources: FeedSource[];
  retainedSources: FeedSource[];
  firstPage: ReturnType<typeof buildFirstPage>;
};
type SnapshotState = {
  snapshot?: Snapshot;
  initialization?: Promise<void>;
  refresh?: Promise<Snapshot>;
  retryAt: number;
  started: boolean;
};

const processScope = globalThis as typeof globalThis & { roomDesignPublicFurnitureSnapshot?: SnapshotState };
const state = (processScope.roomDesignPublicFurnitureSnapshot ??= { retryAt: 0, started: false });
const firstPages = new WeakMap<FurnitureCatalogProduct[], ReturnType<typeof buildFirstPage>>();
const brandsBySnapshot = new WeakMap<FurnitureCatalogProduct[], Map<string, FurnitureCatalogProduct[]>>();
const snapshotPath = () => resolve(
  process.env.ROOM_DESIGN_DATA_DIR || process.env.DATA_DIR || "data",
  "storage", "public-furniture-catalog-v1.json",
);
const visibility = () => ["lighting-block-01-v4", lumenCatalogEnabled(), laudarteCatalogEnabled(), unitedAlabasterCatalogEnabled(), naturedesignCatalogEnabled()].join(",");

export function preparePublicFurnitureProducts<T extends StudioCatalogProduct>(products: T[]) {
  return applyFugaCatalogPrices(products.filter(product =>
    catalogProductHasPhoto(product)
    && !matchesCatalogType(product, "porcelain", product._trail || "")
    && !matchesCatalogType(product, "sanitary", product._trail || "")));
}

export function catalogResponseProduct(product: StudioCatalogProduct) {
  const { _updatedAt, ...publicProduct } = product;
  delete publicProduct._trail;
  const provenance = {
    naturedesign: "naturedesign_price_list",
    giovannetti: "giovannetti_price_list",
    wendelbo: "wendelbo_price_list",
    "cattelan-italia": "cattelan_italia_price_list",
    "calia-italia": "calia_italia_price_list",
    saloni: "saloni_manufacturer_catalog",
    "united-alabaster": "united_alabaster_price_list",
    "andtradition": "andtradition_catalog",
    "101-copenhagen": "101_copenhagen_catalog",
    "acf": "acf_catalog",
    "a-emotional-light": "a_emotional_light_catalog",
    "aiardini": "aiardini_catalog",
    "album": "album_catalog",
    "a-n-d": "a_n_d_catalog",
    "and-costa": "and_costa_catalog",
    "anna-lari": "anna_lari_catalog",
    "arizzi": "arizzi_catalog",
    flos: "flos_catalog", artemide: "artemide_catalog", vibia: "vibia_catalog",
    laudarte: "laudarte_price_list",
    "lumen-center": "lumen_center_price_list",
    gomoon: "gomoon_yml",
    "leve-home": "leve_home_yml",
    norrmobler: "norrmobler_yml",
  }[product.source];
  return { ...publicProduct, canonicalUrl: product.url, updatedAt: _updatedAt, provenance };
}

function firstPageCards(merged: FurnitureCatalogProduct[]) {
  const sorted = [...merged].sort(compareCatalogPriceAvailability);
  return mixCatalogBrands(sorted)
    .slice(0, furnitureCatalogPageSize)
    .map(catalogResponseProduct);
}

function buildFirstPage(products: FurnitureCatalogProduct[], unavailableSources: FeedSource[]) {
  const merged = mergeFugaCatalogCards(products);
  return {
    products: firstPageCards(merged),
    ...furnitureCatalogNavigation(merged, { publicFurniture: true }),
    total: merged.length, page: 1, limit: furnitureCatalogPageSize,
    tileFormats: [], tileDesigns: [], subtypes: [],
    brands: FURNITURE_CATALOG_SOURCES.map(({ id, name }) => ({ id, name, available: !unavailableSources.includes(id) })),
    unavailableSources,
  };
}

function firstPageFor(products: FurnitureCatalogProduct[], unavailableSources: FeedSource[]) {
  let page = firstPages.get(products);
  if (!page) {
    page = buildFirstPage(products, unavailableSources);
    firstPages.set(products, page);
  }
  return page;
}

function catalogNotice(snapshot: Snapshot) {
  const now = Date.now();
  const saved = snapshot.retainedSources.length > 0 || state.retryAt > now || now - snapshot.updatedAt > refreshInterval * 2;
  return saved ? "Показываем сохранённые данные каталога. Цены и наличие могут измениться." : "";
}

export type PublicFurnitureFirstPage = ReturnType<typeof buildFirstPage> & { catalogNotice: string };

async function readSnapshot() {
  try {
    const saved = JSON.parse(await readFile(snapshotPath(), "utf8")) as Snapshot;
    if (Number.isFinite(saved.updatedAt) && saved.visibility === visibility()
      && Array.isArray(saved.unavailableSources) && !saved.unavailableSources.length
      && Array.isArray(saved.retainedSources) && saved.retainedSources.every(source => feedSources.includes(source))
      && Array.isArray(saved.products)
      && saved.products.every(product => product && typeof product.id === "string" && typeof product.image === "string")
      && feedSources.every(source => saved.products.some(product => product.source === source))) {
      const products = [...saved.products.map(normalizeCarpetProduct).filter(product => product.source !== "calia-italia" && product.source !== "saloni" && product.source !== "giovannetti" && product.source !== "wendelbo" && product.source !== "cattelan-italia"),
        ...await loadCaliaItaliaCatalog(), ...await loadSaloniCatalog(), ...await loadGiovannettiCatalog(), ...await loadWendelboCatalog(), ...await loadCattelanCatalog()];
      state.snapshot = { ...saved, products, firstPage: firstPageFor(products, []) };
    }
  } catch {
    // An empty, unreadable or invalid snapshot can be replaced by a fresh import.
  }
}

async function saveSnapshot(snapshot: Snapshot) {
  const file = snapshotPath();
  const temporary = `${file}.${randomUUID()}.tmp`;
  await mkdir(dirname(file), { recursive: true });
  try {
    await writeFile(temporary, JSON.stringify(snapshot), { mode: 0o600 });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

function refreshSnapshot(): Promise<Snapshot> {
  if (state.refresh) return state.refresh;
  state.refresh = (async () => {
    const fetched = await loadFurnitureCatalog({ refreshFeeds: true });
    const fresh = await preparePublicFurnitureProducts(fetched.products);
    const missing = new Set<FurnitureCatalogSource>(fetched.unavailableSources);
    const retainedSources: FeedSource[] = [];
    const supplierProducts = feedSources.flatMap(source => {
      const incoming = fresh.filter(product => product.source === source);
      if (!missing.has(source) && incoming.length) return incoming;
      const previous = state.snapshot?.products.filter(product => product.source === source) ?? [];
      if (!previous.length) throw new Error(`No complete public catalog has been saved for ${source}`);
      retainedSources.push(source);
      return previous;
    });
    const products = [...supplierProducts, ...fresh.filter(product => product.source !== "norrmobler" && product.source !== "leve-home")];
    const snapshot: Snapshot = {
      updatedAt: Date.now(), visibility: visibility(), products, unavailableSources: [], retainedSources,
      firstPage: firstPageFor(products, []),
    };
    if (retainedSources.length) {
      console.warn("Using saved public catalog data for:", retainedSources.join(", "));
    }
    await saveSnapshot(snapshot);
    state.snapshot = snapshot;
    state.retryAt = 0;
    return snapshot;
  })().catch(error => {
    state.retryAt = Date.now() + retryDelay;
    console.warn("Could not refresh the public furniture catalog snapshot:", error instanceof Error ? error.message : "Unknown error");
    throw error;
  }).finally(() => {
    state.refresh = undefined;
  });
  return state.refresh;
}

export function startPublicFurnitureSnapshotRefresh() {
  if (state.started) return;
  state.started = true;
  async function run() {
    await (state.initialization ??= readSnapshot());
    const snapshot = await refreshSnapshot().catch(() => undefined);
    const delay = !snapshot || snapshot.retainedSources.length ? retryDelay : refreshInterval;
    setTimeout(() => void run(), delay).unref();
  }
  void run();
}

export async function loadPublicFurnitureSnapshot() {
  await (state.initialization ??= readSnapshot());
  if (!state.snapshot && state.retryAt > Date.now()) throw new Error("Public furniture catalog refresh failed");
  const snapshot = state.snapshot ?? await refreshSnapshot();
  return {
    products: await applyPreviewCatalogRetail(await priceCopenhagenCards(snapshot.products)),
    unavailableSources: snapshot.unavailableSources,
    catalogNotice: catalogNotice(snapshot),
  };
}

export async function loadPublicFurnitureBrandProducts(slug: string) {
  const { products } = await loadPublicFurnitureSnapshot();
  let brands = brandsBySnapshot.get(products);
  if (!brands) {
    brands = new Map();
    for (const product of products) {
      const key = product.brandId ?? publicBrandSlug(product.brand);
      const items = brands.get(key);
      if (items) items.push(product);
      else brands.set(key, [product]);
    }
    brandsBySnapshot.set(products, brands);
  }
  return brands.get(slug) ?? [];
}

export async function readPublicFurnitureFirstPage(): Promise<PublicFurnitureFirstPage | undefined> {
  await (state.initialization ??= readSnapshot());
  const snapshot = state.snapshot;
  if (!snapshot) return undefined;
  const firstPage = firstPageFor(snapshot.products, snapshot.unavailableSources);
  const priced = await applyPreviewCatalogRetail(await priceCopenhagenCards(snapshot.products));
  const products = priced === snapshot.products ? firstPage.products : firstPageCards(mergeFugaCatalogCards(priced));
  return { ...firstPage, products, catalogNotice: catalogNotice(snapshot) };
}

export async function readSavedFurnitureFeeds(): Promise<FurnitureCatalogProduct[]> {
  await (state.initialization ??= readSnapshot());
  return state.snapshot?.products.filter(product => feedSources.some(source => source === product.source)) ?? [];
}
