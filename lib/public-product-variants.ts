import type { FurnitureCatalogProduct, FurnitureCatalogSource } from "./furniture-catalog";
import { publicProductHref } from "./public-catalog.ts";
import { fugaPriceProducts, fugaPriceRows } from "./fuga-price-variants.ts";
import { fugaCatalogGroup } from "./fuga-catalog-groups.ts";
import type { LumenProduct } from "./lumen-center-catalog";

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
    light: "",
    swatch: swatch && /^#[0-9a-f]{6}$/i.test(swatch) ? swatch : undefined,
    priceCategory: member?.finish?.priceCategory,
    finishKey: JSON.stringify([collection, finish]),
  };
}

type Configuration = ReturnType<typeof configuration>;
type LumenConfiguration = Configuration & { article: string; disabled?: boolean };
export type CatalogProductVariants = ReturnType<typeof publicProductVariants> & {
  configurations?: LumenConfiguration[];
};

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
  const grouped = fugaCatalogGroup(product);
  return codes.flatMap(code => {
    const [size, finishes] = fugaPriceRows[code];
    return finishes.map(finish => ({
      id: `${code}-${finish}`,
      code,
      finish: grouped && finish === "marble-rivera" ? "Мрамор Riviera" : finishLabels[finish],
      dimensions: formatDimensions(size ?? [product.widthMm, product.depthMm, product.heightMm]),
      dimensionsMm: size ?? [product.widthMm, product.depthMm, product.heightMm],
    }));
  });
}

export function catalogFactoryVariant(product: FurnitureCatalogProduct, id: string) {
  return factoryVariants(product).find(variant => variant.id === id);
}

type ChoiceAxis = "finishKey" | "collection" | "dimensions" | "light";

function choices(options: Configuration[], axis: ChoiceAxis, ...preserve: ChoiceAxis[]) {
  const active = options[0];
  const matches = (option: Configuration) => preserve.filter(key => option[key] === active[key]).length;
  const choices = new Map<string, Configuration>();
  for (const option of options) {
    const value = option[axis];
    const existing = choices.get(value);
    if (!existing || matches(option) > matches(existing)) {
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
  const publishedGroup = fugaCatalogGroup(product);
  if (publishedGroup) {
    const base = configuration(product);
    const baseId = catalogFactoryBaseSelection(product);
    const factory = factoryVariants(product);
    const configurations = factory.map(variant => ({
      ...base,
      href: variant.id === baseId ? base.href : `${base.href}?variant=${variant.id}`,
      finish: variant.finish,
      dimensions: variant.dimensions,
      finishKey: variant.finish,
    }));
    const current = configurations[factory.findIndex(option => option.id === (factoryVariantId ?? baseId))] ?? base;
    const ordered = [current, ...configurations.filter(option => option !== current)];
    const publishedFinishes = new Map(publishedGroup.flatMap(member => {
      const option = configurations[factory.findIndex(variant => variant.id === member.variant)];
      return option ? [[option.finishKey, option] as const] : [];
    }));
    const finishes = choices(ordered, "finishKey", "dimensions").map(option =>
      option.finishKey === current.finishKey ? current : publishedFinishes.get(option.finishKey) ?? option,
    );
    return {
      current,
      collections: [current],
      finishes,
      allFinishes: finishes,
      sizes: choices(ordered, "dimensions", "finishKey")
        .sort((left, right) => left.dimensions.localeCompare(right.dimensions, "ru", { numeric: true })),
      lights: [] as Configuration[],
    };
  }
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
    lights: [] as Configuration[],
  };
}

export function lumenProductVariants(product: FurnitureCatalogProduct, item: LumenProduct, sku: string): CatalogProductVariants {
  return catalogMatrixVariants(product, item.variants.map(variant => ({
    id: variant.sku, article: variant.article ?? variant.sku,
    finish: variant.finish, size: variant.size, light: variant.light,
  })), sku);
}

export function catalogMatrixVariants(product: FurnitureCatalogProduct, variants: readonly {
  id: string; article?: string; finish: string; size: string; light?: string;
}[], selectedId: string): CatalogProductVariants {
  const base = configuration(product);
  const options: LumenConfiguration[] = variants.map(variant => ({
    ...base,
    article: variant.article ?? "",
    href: variant.id === variants[0].id ? base.href : `${base.href}?variant=${encodeURIComponent(variant.id)}`,
    finish: variant.finish,
    dimensions: variant.size,
    light: variant.light ?? "",
    finishKey: variant.finish,
  }));
  const current = options[variants.findIndex(variant => variant.id === selectedId)] ?? options[0];
  const ordered = [current, ...options.filter(option => option !== current)];
  const axisOptions = (axis: "finishKey" | "dimensions" | "light", ...fixed: ("finishKey" | "dimensions" | "light")[]) => {
    const matching = new Map(choices(ordered.filter(option => fixed.every(key => option[key] === current[key])), axis)
      .map(option => [option[axis], option]));
    return choices(ordered, axis).map(option => matching.get(option[axis]) ?? { ...option, disabled: true });
  };
  const finishes = axisOptions("finishKey", "dimensions", "light");
  return {
    current,
    collections: [current],
    finishes,
    allFinishes: finishes,
    sizes: axisOptions("dimensions", "finishKey", "light"),
    lights: axisOptions("light", "dimensions", "finishKey"),
    configurations: options,
  };
}
