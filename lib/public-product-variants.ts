import type { FurnitureCatalogProduct, FurnitureCatalogSource } from "./furniture-catalog";
import { publicProductHref } from "./public-catalog.ts";
import { fugaPriceProducts, fugaPriceRows } from "./fuga-price-variants.ts";

type VariantMember = {
  id: string;
  article: string;
  finish?: { label: string; collection?: string; swatch?: string; priceCategory?: string };
};

export type ProductVariantGroup = {
  source: FurnitureCatalogSource;
  brand: string;
  members: readonly VariantMember[];
};

// This list is for alternatives with independent, published catalog SKUs.
const variantGroups: readonly ProductVariantGroup[] = [];

const finishLabels: Record<string, string> = {
  standard: "",
  wood: "Дерево",
  "solid-wood": "Столешница из массива",
  "marble-aura": "Мрамор Aura",
  "marble-rivera": "Мрамор Rivera",
  "porcelain-vitali": "Керамогранит Vitali",
  "porcelain-marsel": "Керамогранит Marsel",
  "fabric-dream": "Ткань Dream",
  "fabric-elegant": "Ткань Elegant",
  "fabric-premium": "Ткань Premium",
  leather: "Кожа",
  "leather-top": "Столешница с отделкой из кожи",
  melamine: "Меламин",
  mirror: "Зеркальная столешница",
  slate: "Сланцевая столешница",
};

function formatDimensions(size: readonly (number | null | undefined)[]) {
  return size.some(Boolean) ? `${size.map(value => value || "—").join(" × ")} мм` : "";
}

function matchesMember(product: FurnitureCatalogProduct, member: VariantMember) {
  return product.sourceId === member.id && product.article === member.article;
}

function configuration(product: FurnitureCatalogProduct, member?: VariantMember) {
  const material = product.material.trim();
  const suppliedFinish = [material, product.color.trim()]
    .filter(value => value && value.toLocaleLowerCase("ru") !== product.brand.toLocaleLowerCase("ru"));
  const finish = member?.finish?.label || [...new Set(suppliedFinish)].join(" · ");
  const size = [product.widthMm, product.depthMm, product.heightMm];
  const dimensions = formatDimensions(size);
  const collection = member?.finish?.collection || "";
  const swatch = member?.finish?.swatch;
  return {
    href: publicProductHref(product),
    finish, collection, dimensions,
    swatch: swatch && /^#[0-9a-f]{6}$/i.test(swatch) ? swatch : undefined,
    priceCategory: member?.finish?.priceCategory,
    finishKey: JSON.stringify([collection, finish]),
  };
}

type Configuration = ReturnType<typeof configuration>;

type CatalogProductIdentity = Pick<FurnitureCatalogProduct, "brand" | "article" | "sourceId"> & { source: string };

function factoryEntry(product: CatalogProductIdentity) {
  if (product.source !== "norrmobler" || product.brand.trim().toUpperCase() !== "FUGA") return undefined;
  const entry = fugaPriceProducts[product.article];
  return entry?.[0] === product.sourceId ? entry : undefined;
}

export function catalogFactoryBaseSelection(product: CatalogProductIdentity) {
  return factoryEntry(product)?.[2];
}

function factoryVariants(product: FurnitureCatalogProduct) {
  const entry = factoryEntry(product);
  if (!entry) return [];
  const [, codes] = entry;
  return codes.flatMap(code => {
    const [size, finishes] = fugaPriceRows[code];
    return finishes.map(finish => ({
      id: `${code}-${finish}`,
      code,
      finish: finishLabels[finish],
      dimensions: formatDimensions(size ?? [product.widthMm, product.depthMm, product.heightMm]),
    }));
  });
}

export function catalogFactoryVariant(product: FurnitureCatalogProduct, id: string) {
  return factoryVariants(product).find(variant => variant.id === id);
}

function choices(options: Configuration[], axis: "finishKey" | "collection" | "dimensions", preserve: "finishKey" | "dimensions") {
  const active = options[0];
  const choices = new Map<string, Configuration>();
  for (const option of options) {
    const value = option[axis];
    const existing = choices.get(value);
    if (!existing || (existing[preserve] !== active[preserve] && option[preserve] === active[preserve])) {
      choices.set(value, option);
    }
  }
  return [...choices.values()];
}

export function publicProductVariants(
  product: FurnitureCatalogProduct,
  catalog: FurnitureCatalogProduct[],
  groups: readonly ProductVariantGroup[] = variantGroups,
  factoryVariantId?: string,
) {
  const group = groups.find(group => group.source === product.source && group.brand === product.brand
    && group.members.some(member => matchesMember(product, member)));
  const base = configuration(product, group?.members.find(member => matchesMember(product, member)));
  const factory = factoryVariants(product);
  const baseId = factoryEntry(product)?.[2];
  const baseOption = factory.find(variant => variant.id === baseId);
  if (baseOption?.finish) {
    base.finish = baseOption.finish;
    base.finishKey = JSON.stringify(["", base.finish]);
  } else if (base.finish && factory.some(variant => variant.finish === base.finish)) {
    base.finishKey = "catalog";
    base.finish = `${base.finish} · из каталога`;
  }
  const factoryOptions = factory.map(variant => ({
    ...base,
    href: `${base.href}?variant=${variant.id}`,
    finish: variant.finish || base.finish,
    dimensions: variant.dimensions,
    finishKey: variant.finish ? JSON.stringify(["", variant.finish]) : base.finishKey,
  }));
  const current = factoryOptions.find(option => option.href === `${base.href}?variant=${factoryVariantId}`) || base;
  const baseHref = baseId ? `${base.href}?variant=${baseId}` : "";
  const configurations = [current, ...[base, ...factoryOptions].filter(option => option !== current && option.href !== baseHref)];
  for (const member of group?.members ?? []) {
    if (matchesMember(product, member)) continue;
    const matches = catalog.filter(item => item.source === group?.source && item.brand === group.brand && matchesMember(item, member));
    if (matches.length === 1) configurations.push(configuration(matches[0], member));
  }
  return {
    current,
    collections: choices(configurations, "collection", "dimensions"),
    finishes: choices(configurations.filter(option => option.collection === current.collection), "finishKey", "dimensions"),
    allFinishes: choices(configurations, "finishKey", "dimensions"),
    sizes: choices(configurations, "dimensions", "finishKey")
      .sort((left, right) => left.dimensions.localeCompare(right.dimensions, "ru", { numeric: true })),
  };
}
