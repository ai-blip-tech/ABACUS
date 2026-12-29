import { applyPreviewCatalogRetail, previewCatalogSelectionPrice } from "./preview-catalog-retail";
import { copenhagenPriceLookup } from "./copenhagen-prices";
import { isLightingBrand, lightingModel, loadLightingBrand } from "./lighting-source";
import { cache } from "react";
import { caliaItaliaSlug } from "./calia-italia";
import { caliaItaliaProduct, loadCaliaItaliaCatalog } from "./calia-italia-source";
import { loadCattelanCatalog } from "./cattelan-italia-source";
import { cattelanEnabled, cattelanSlug } from "./cattelan-italia";
import { loadWendelboCatalog, loadWendelboSelection, wendelboArticleVariant } from "./wendelbo-source";
import { wendelboEnabled } from "./wendelbo";
import { loadGiovannettiCatalog } from "./giovannetti-source";
import { loadNaturedesignCatalog } from "./naturedesign-source";
import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { isCeramicBrand } from "./ceramic-brands";
import { ceramicProductDetails, loadCeramicBrandCatalog } from "./public-ceramic-catalog";
import { publicFurnitureSubtype, publicFurnitureType } from "./public-furniture-taxonomy";
import { normalizeCatalogText, publicBrandHref, publicBrandTypes, publicProductHref, publicProductType } from "./public-catalog";
import { publicBrandProfile } from "./public-brand-profiles";
import { saloniSlug } from "./saloni-brand";
import { loadSaloniCatalog } from "./saloni-source";
import { loadPublicFurnitureBrandProducts } from "./public-furniture-catalog-snapshot";
import { applyFugaCatalogPrices } from "./fuga-catalog-price";
import { mergeFugaCatalogCards } from "./fuga-catalog-groups";
import { lumenProductTypes } from "./lumen-center-catalog";
import { loadLumenCenterCatalog, lumenProduct } from "./lumen-center-source";
import { loadUnitedAlabasterCatalog, unitedAlabasterProduct } from "./united-alabaster-source";
import { loadLaudarteCatalog, laudarteProduct } from "./laudarte-source";
import { publicProductCollection } from "./public-product-collection";
import { brandEditorialFeed, brandFeedPageSize } from "./brand-editorial";
import { fugaEditorialDescription } from "./fuga-editorial-description";

const pageSize = brandFeedPageSize;
export const sortOptions = [
  { value: "", label: "Подборка Room Design" },
  { value: "price-asc", label: "Сначала дешевле" },
  { value: "price-desc", label: "Сначала дороже" },
  { value: "name", label: "По названию" },
];
const typeLabels: Record<string, string> = {
  sideboard: "Серванты и буфеты", painting: "Картины", bar_table: "Барные столы",
  armchair: "Кресла", chair: "Стулья", sofa: "Диваны", dining_table: "Обеденные столы",
  coffee_table: "Журнальные столы", desk_table: "Письменные и туалетные столы",
  console: "Консоли", shoe_rack: "Обувницы", bed: "Кровати", rug: "Ковры",
  light: "Светильники", cabinet: "Шкафы", dresser: "Комоды", nightstand: "Прикроватные тумбы",
  tv_stand: "ТВ-тумбы", shelving: "Стеллажи", shelf: "Полки", bar_stool: "Барные стулья", bench: "Скамьи",
  ottoman: "Пуфы", daybed: "Кушетки", mirror: "Зеркала", screen: "Ширмы", wall_storage: "Настенные секции",
  living_system: "Модульные системы", kitchen_accessory: "Аксессуары для кухни", pet_bed: "Лежанки для собак", vase: "Вазы",
};
const tableTypes = ["dining_table", "coffee_table", "side_table", "desk_table", "bar_table"];

export type BrandSearch = Record<string, string | string[] | undefined>;
export type BrandCard = {
  brand: string;
  id: string;
  href: string;
  name: string;
  image: string;
  available: boolean;
  hideStock?: boolean;
  type: string;
  dimensions: string;
  article: string;
  price: string;
  priceOnRequest?: boolean;
  editorial?: { image: string; positionY?: number; fullFrame?: boolean; heading: string; byline: string; description: string };
};
export type BrandChunk = {
  products: BrandCard[];
  nextHref: string | null;
};

const localFactoryCatalogs = new Map([
  [caliaItaliaSlug, loadCaliaItaliaCatalog],
  ["naturedesign", loadNaturedesignCatalog],
  ["giovannetti", loadGiovannettiCatalog],
  ["wendelbo", loadWendelboCatalog],
  [cattelanSlug, loadCattelanCatalog],
  ["lumen-center", loadLumenCenterCatalog],
  ["laudarte", loadLaudarteCatalog],
  ["united-alabaster", loadUnitedAlabasterCatalog],
] satisfies [string, () => Promise<FurnitureCatalogProduct[]>][]);

const brandData = cache(async (slug: string) => {
  if (isLightingBrand(slug)) return applyPreviewCatalogRetail(await loadLightingBrand(slug));
  if (isCeramicBrand(slug)) return loadCeramicBrandCatalog(slug).catch(() => []);
  if (slug === saloniSlug) {
    const [factoryItems, savedItems] = await Promise.all([
      loadSaloniCatalog(),
      loadPublicFurnitureBrandProducts(slug).catch(() => []),
    ]);
    return applyPreviewCatalogRetail([...factoryItems, ...savedItems.filter(product => product.brandId === saloniSlug && product.source !== saloniSlug)]);
  }
  const loadFactoryCatalog = localFactoryCatalogs.get(slug);
  if (loadFactoryCatalog) return applyPreviewCatalogRetail(await loadFactoryCatalog());
  return applyPreviewCatalogRetail(await applyFugaCatalogPrices(await loadPublicFurnitureBrandProducts(slug)));
});

function brandTypes(items: FurnitureCatalogProduct[]) {
  if (items[0]?.source === "vibia") {
    return [...new Set(items.map(item => item.collection).filter((name): name is string => !!name))]
      .sort((a,b) => a.localeCompare(b,"en")).map(name => ({type: normalizeCatalogText(name), name}));
  }
  if (isLightingBrand(items[0]?.source) || items[0]?.source === "lumen-center" || items[0]?.source === "laudarte" || items[0]?.source === "united-alabaster") {
    const available = new Set(items.map(item => item.subtype));
    const lighting = Object.entries(lumenProductTypes).filter(([, entry]) => available.has(entry.label))
      .map(([type, { label: name }]) => ({ type: "light-" + type, name }));
    const furniture = new Map<string, string>();
    for (const item of items) {
      if (!item.catalogType) continue;
      const category = publicProductType(item);
      if (!category || category.type === "light") continue;
      if (category.type === "decor") {
        furniture.set("decor", "Весь декор");
        const subtype = publicFurnitureSubtype(item, category.type);
        if (subtype) furniture.set("decor-" + normalizeCatalogText(subtype), subtype);
      } else {
        furniture.set(category.type, typeLabels[category.type] ?? category.name);
      }
    }
    if (furniture.size && lighting.length) {
      furniture.set("furniture", "Вся мебель");
      furniture.set("light", "Всё освещение");
    }
    return [...lighting, ...Array.from(furniture, ([type, name]) => ({ type, name }))]
      .sort((first, second) => first.name.localeCompare(second.name, "ru-RU"));
  }
  const types = publicBrandTypes(items).map(({ type, name }) => ({ type: type as string, name: typeLabels[type] || name }));
  if (types.some(({ type }) => tableTypes.includes(type))) types.push({ type: "tables", name: "Столы" });
  return types.sort((first, second) => first.name.localeCompare(second.name, "ru-RU"));
}

function filterProducts(items: FurnitureCatalogProduct[], query: string, type: string, stock: boolean, ceramic = false) {
  const terms = normalizeCatalogText(query).split(" ").filter(Boolean);
  const acceptedTypes = type === "tables" ? tableTypes : [type];
  return items.filter(product => {
    if (stock && !product.available) return false;
    const local = lightingModel(product.source, product.sourceId) ?? (product.source === "lumen-center" ? lumenProduct(product.sourceId)
      : product.source === "laudarte" ? laudarteProduct(product.sourceId)
      : product.source === "united-alabaster" ? unitedAlabasterProduct(product.sourceId) : undefined);
    if (type) {
      if (product.source === "vibia") {
        if (type !== normalizeCatalogText(product.collection ?? "")) return false;
      } else if (ceramic) {
        if (type !== product.subtype) return false;
      } else if (local && local.type !== "decor" && local.type !== "furniture") {
        if (type !== "light" && type !== "light-" + local.type) return false;
      } else {
        const canonical = publicFurnitureType(product);
        const decorSubtype = canonical === "decor" ? publicFurnitureSubtype(product, canonical) : "";
        const matchesDecor = decorSubtype && type === "decor-" + normalizeCatalogText(decorSubtype);
        if (!acceptedTypes.includes(canonical) && !matchesDecor && !(type === "furniture" && local)) return false;
      }
    }
    const searchable = normalizeCatalogText([product.name, product.article, product.brand, product.subtype, ...(local?.variants.flatMap(option => option.legacyId ? [option.sku, option.finish] : [option.sku]) ?? []),
      ...(product.source === caliaItaliaSlug ? caliaItaliaProduct(product.sourceId)?.variants.map(option => option.article) ?? [] : [])].join(" "));
    return (product.source === "wendelbo" && !!wendelboArticleVariant(product.sourceId, query)) || terms.every(term => searchable.includes(term));
  });
}

function sortProducts(products: FurnitureCatalogProduct[], sort: string, featured: string[] = [], ceramic = false) {
  if (sort === "name") return products.sort((first, second) => first.name.localeCompare(second.name, "ru"));
  if (sort === "price-asc" || sort === "price-desc") {
    return products.sort((first, second) => {
      const firstPrice = ceramic ? ceramicProductDetails(first).price : first.price;
      const secondPrice = ceramic ? ceramicProductDetails(second).price : second.price;
      if (firstPrice <= 0 || secondPrice <= 0) return Number(secondPrice > 0) - Number(firstPrice > 0);
      return sort === "price-asc" ? firstPrice - secondPrice : secondPrice - firstPrice;
    });
  }
  if (!featured.length) return products;
  const ranks = new Map(featured.map((id, index) => [id, index]));
  const rank = (product: FurnitureCatalogProduct) => ranks.get(`${product.source}:${product.sourceId}`) ?? ranks.size;
  return products.sort((first, second) => rank(first) - rank(second));
}

function brandCard(product: FurnitureCatalogProduct, ceramic: boolean, query: string, variant?: string): BrandCard {
  const code = product.source === "101-copenhagen" ? query.match(/\b\d{6}\b/)?.[0]
    : product.source === "vibia" && query.match(/\b\d{4}\b/)?.[0];
  const tokens = product.source === "and-costa" && query ? normalizeCatalogText(query).split(" ") : [];
  const choice = code || tokens.length ? lightingModel(product.source, product.sourceId)?.variants.find(v =>
    v.sku === code || tokens.includes(normalizeCatalogText(v.sku)) ||
    (v.legacyId && tokens.includes(normalizeCatalogText(v.finish).split(" ")[0]))) : undefined;
  const surface = ceramic ? ceramicProductDetails(product) : undefined;
  const size = choice?.dimensionsMm;
  const dimensions = size ? [size.width, size.depth, size.height] : [product.widthMm, product.depthMm, product.heightMm];
  return {
    id: product.id,
    brand: product.brand,
    href: publicProductHref(product) + (variant || choice ? "?variant=" + encodeURIComponent(variant ?? choice?.sku ?? "") : ""),
    name: product.name,
    image: choice?.image ?? product.image,
    available: product.available,
    hideStock: product.source === cattelanSlug || product.source === "wendelbo" || product.source === "giovannetti" || isLightingBrand(product.source) || product.source === "united-alabaster" || product.source === "naturedesign" || product.source === caliaItaliaSlug || product.source === saloniSlug || undefined,
    type: surface ? product.subtype : isLightingBrand(product.source) || product.source === "lumen-center" || product.source === "laudarte" || product.source === "united-alabaster" || product.source === "naturedesign" || product.source === caliaItaliaSlug || product.source === saloniSlug ? product.subtype : publicProductType(product)?.name || "",
    dimensions: surface?.dimensions ?? (dimensions.some(Boolean) ? `${dimensions.map(value => value || "—").join(" × ")} мм` : ""),
    article: product.source === "vibia" ? "" : choice?.article ?? product.article,
    priceOnRequest: isLightingBrand(product.source) && !product.price,
    price: surface?.priceLabel ?? (product.price > 0 ? `${product.priceFrom ? "от " : ""}${product.price.toLocaleString("ru-RU")} ₽${product.priceUnit === "модуль" ? " за модуль" : ""}` : isLightingBrand(product.source) ? "По запросу" : "Цена по запросу"),
  };
}

export async function getBrandCatalog(brand: string, search: BrandSearch) {
  const profile = publicBrandProfile(brand);
  if ((brand === cattelanSlug && !cattelanEnabled()) || (brand === saloniSlug && !profile) || (brand === "wendelbo" && !wendelboEnabled())) return null;
  const items = profile?.catalogPending ? [] : await brandData(brand);
  const name = brand === saloniSlug ? profile?.displayName : items[0]?.brand ?? profile?.displayName;
  if (!name) return null;
  const base = publicBrandHref(name);
  const ceramic = isCeramicBrand(brand);
  const types = ceramic
    ? [...new Set(items.map(item => item.subtype).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "ru")).map(name => ({ type: name, name }))
    : brandTypes(items);
  const query = typeof search.q === "string" ? search.q.trim().slice(0, 100) : "";
  const type = typeof search.type === "string" && types.some(option => option.type === search.type) ? search.type : "";
  const sort = typeof search.sort === "string" && sortOptions.some(option => option.value === search.sort) ? search.sort : "";
  const stock = !isLightingBrand(brand) && search.stock === "1";
  const about = Boolean(profile?.catalogPending) || search.tab === "about";
  const collection = typeof search.collection === "string" ? search.collection.slice(0, 256) : "";
  const collectionItems = collection ? items.filter(product => publicProductCollection(product)?.key === collection) : items;
  const collectionName = collection && collectionItems[0] ? publicProductCollection(collectionItems[0])?.name : undefined;
  let matches = filterProducts(collectionItems, query, type, stock, ceramic);
  const sku = brand === "101-copenhagen" && query.match(/\b\d{6}\b/)?.[0];
  if (sku) {
    const priceFor = await copenhagenPriceLookup();
    matches = await Promise.all(matches.map(async product => {
      if (!lightingModel(product.source, product.sourceId)?.variants.some(v => v.sku === sku)) return product;
      const price = await previewCatalogSelectionPrice(product, { variant: sku });
      return { ...product, price: price ?? priceFor(sku) };
    }));
  }
  const matchedWendelboVariants = new Map<string, string>();
  if (brand === "wendelbo" && query) {
    matches = await Promise.all(matches.map(async product => {
      const id = wendelboArticleVariant(product.sourceId, query);
      if (!id) return product;
      const selection = await loadWendelboSelection(product.sourceId, id);
      if (!selection) return product;
      matchedWendelboVariants.set(product.sourceId, id);
      const price = await previewCatalogSelectionPrice(selection.product, { variant: id });
      return price === undefined ? selection.product : { ...selection.product, price };
    }));
  }
  const filtered = sortProducts(mergeFugaCatalogCards(matches), sort, profile?.featuredSourceIds, ceramic);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const requestedPage = typeof search.page === "string" && /^[1-9]\d*$/.test(search.page) ? Number(search.page) : 1;
  if (!about && requestedPage > pages) return null;
  const page = Math.min(requestedPage, pages);

  function listHref(target: number, aboutTab = false) {
    const filters = new URLSearchParams();
    if (query) filters.set("q", query);
    if (type) filters.set("type", type);
    if (sort) filters.set("sort", sort);
    if (stock) filters.set("stock", "1");
    if (collection) filters.set("collection", collection);
    if (target > 1) filters.set("page", String(target));
    if (aboutTab) filters.set("tab", "about");
    return filters.size ? `${base}?${filters}` : base;
  }

  const listUrl = listHref(page);
  const featureFeed = brandEditorialFeed(filtered, Boolean(sort));
  const chunk: BrandChunk = {
    products: featureFeed.slice((page - 1) * pageSize, page * pageSize).map(({ product, editorialImage, positionY }) => {
      const card = brandCard(product, ceramic, query, matchedWendelboVariants.get(product.sourceId));
      if (!editorialImage || matchedWendelboVariants.has(product.sourceId)) return card;
      const moria = product.brand === "FUGA" && product.article === "FUG00051";
      const description = (ceramic ? [publicProductCollection(product)?.name, ceramicProductDetails(product).finish || undefined, card.dimensions].filter(Boolean).join(" · ") : moria ? "Выразительный рисунок мрамора и скульптурная композиция столов MORIA."
        : fugaEditorialDescription(product, items)).replace(/\s+/g, " ").trim();
      const excerpt = description.length > 200 ? description.slice(0, 200).replace(/\s+\S*$/, "") + "…" : description;
      return {
        ...card,
        editorial: {
          image: editorialImage,
          positionY,
          fullFrame: product.source === cattelanSlug || undefined,
          heading: moria ? "Мрамор. Чистая форма." : card.name,
          byline: [name, moria ? "MORIA" : card.type].filter(Boolean).join(" · "),
          description: excerpt || [card.type, card.dimensions].filter(Boolean).join(" · "),
        },
      };
    }),
    nextHref: page < pages ? listHref(page + 1) : null,
  };
  return {
    name, base, profile, types, query, type, sort, stock, collection, collectionName, about, listUrl, chunk,
    startUrl: listHref(1), aboutUrl: listHref(page, true),
    total: mergeFugaCatalogCards(items).length, filteredCount: filtered.length,
    hero: profile?.hero ?? items.find(product => product.image),
  };
}
