import { isLightingBrand, type LightingBrand } from "./lighting-brands.ts";
import type { FurnitureCatalogProduct } from "./furniture-catalog";

export type LumenProductType = "fixture" | "portable" | "pendant" | "wall" | "ceiling" | "wall-ceiling" | "table" | "floor" | "outdoor" | "accessory" | "spot" | "picture";

export const lumenProductTypes: Record<LumenProductType, { label: string; name: string }> = {
  fixture: { label: "Светильники", name: "Светильник" },
  portable: { label: "Переносные светильники", name: "Переносной светильник" },
  pendant: { label: "Подвесные светильники", name: "Подвесной светильник" },
  wall: { label: "Настенные светильники", name: "Настенный светильник" },
  ceiling: { label: "Потолочные светильники", name: "Потолочный светильник" },
  "wall-ceiling": { label: "Настенно-потолочные светильники", name: "Настенно-потолочный светильник" },
  table: { label: "Настольные светильники", name: "Настольный светильник" },
  floor: { label: "Торшеры", name: "Торшер" },
  outdoor: { label: "Уличные светильники", name: "Уличный светильник" },
  accessory: { label: "Комплектующие", name: "Комплектующая" },
  spot: { label: "Точечные светильники", name: "Точечный светильник" },
  picture: { label: "Подсветка картин", name: "Светильник для картин" },
};

export type LumenSelection = {
  legacyId?: string;
  description?: string;
  official?: string;
  mainPhotos?: string[];
  photos?: string[];
  sku: string;
  article?: string;
  image?: string;
  technicalDrawing?: string;
  datasheet?: string;
  dimensionsMm?: { width: number | null; depth: number | null; height: number | null };
  finish: string;
  size: string;
  light: string;
  specs: { name: string; value: string }[];
};

export type LumenDocuments = {
  datasheet?: string;
  manual?: string;
  model?: string;
  photometry?: string;
};

export type LumenProduct = {
  id: string;
  model: string;
  collection?: string;
  image: string;
  mainPhotos?: string[];
  photos: string[];
  diagram?: boolean;
  drawings?: string[];
  description: string;
  descriptionNote?: string;
  component?: boolean;
  official: string;
  modelArchive?: string;
  supplierHasModel?: boolean;
  designerProfile?: string;
  documents?: LumenDocuments;
  compatibleProducts?: string[];
  variants: LumenSelection[];
} & (
  | { type: LumenProductType }
  | { type: "furniture" | "decor"; catalogType: string; subtype: string; prefix: string }
);

export function collectionProductName(item: LumenProduct) {
  const prefix = "catalogType" in item ? item.prefix : lumenProductTypes[item.type].name;
  return prefix + " " + item.model;
}

export function lumenCatalogEnabled() {
  if (process.env.NODE_ENV === "production") return process.env.ROOM_DESIGN_LUMEN_CENTER_ENABLED === "1";
  return process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_LUMEN_CENTER_PREVIEW === "1";
}

export function isLumenCatalogImage(source: string) {
  return /^\/catalog-brand-photos\/lumen-center\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(source);
}

export function lumenFurnitureProduct(item: LumenProduct, price: number): FurnitureCatalogProduct {
  return lightingFurnitureProduct(item, price, "lumen-center", "Lumen Center");
}

export function lightingFurnitureProduct(item: LumenProduct, price: number, source: LightingBrand | "lumen-center" | "laudarte" | "united-alabaster", brand: string): FurnitureCatalogProduct {
  const base = item.variants[0];
  const dims = base.dimensionsMm;
  return {
    id: `${source}:${item.id}`,
    source,
    sourceId: item.id,
    hasModel3D: item.supplierHasModel ?? Boolean(item.modelArchive),
    brand,
    collection: item.collection,
    name: collectionProductName(item),
    article: base.article ?? base.sku,
    image: item.image,
    images: item.mainPhotos ?? [item.image],
    url: item.official,
    price,
    oldPrice: 0,
    available: false,
    ...("catalogType" in item
      ? { category: item.type === "decor" ? "Декор" : "Мебель", subtype: item.subtype, catalogType: item.catalogType }
      : { category: "Освещение", subtype: lumenProductTypes[item.type].label }),
    color: base.finish,
    material: source !== "lumen-center" ? base.specs.find(spec => spec.name === "Материал")?.value ?? "" : "",
    widthMm: dims?.width ?? null,
    depthMm: dims?.depth ?? null,
    heightMm: dims?.height ?? null,
    description: item.description,
    parameters: item.designerProfile ? [...base.specs, { name: "Профиль дизайнера", value: item.designerProfile }] : base.specs,
  };
}

export function isCollectionImage(src: string) {
  const match = /^\/catalog-brand-photos\/([a-z0-9-]+)\/[0-9a-f]{20}\.webp$/.exec(src);
  return !!match && isLightingBrand(match[1]);
}
