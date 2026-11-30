import type { FurnitureCatalogProduct } from "./furniture-catalog";

export type LumenProductType = "pendant" | "wall" | "ceiling" | "wall-ceiling" | "table" | "floor" | "outdoor" | "accessory";

export const lumenProductTypes: Record<LumenProductType, { label: string; name: string }> = {
  pendant: { label: "Подвесные светильники", name: "Подвесной светильник" },
  wall: { label: "Настенные светильники", name: "Настенный светильник" },
  ceiling: { label: "Потолочные светильники", name: "Потолочный светильник" },
  "wall-ceiling": { label: "Настенно-потолочные светильники", name: "Настенно-потолочный светильник" },
  table: { label: "Настольные светильники", name: "Настольный светильник" },
  floor: { label: "Торшеры", name: "Торшер" },
  outdoor: { label: "Уличные светильники", name: "Уличный светильник" },
  accessory: { label: "Комплектующие", name: "Комплектующая" },
};

export type LumenSelection = {
  sku: string;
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
  type: LumenProductType;
  collection?: string;
  image: string;
  photos: string[];
  diagram?: boolean;
  description: string;
  descriptionNote?: string;
  component?: boolean;
  official: string;
  modelArchive?: string;
  documents?: LumenDocuments;
  compatibleProducts?: string[];
  variants: LumenSelection[];
};

export function lumenCatalogEnabled() {
  if (process.env.NODE_ENV === "production") return process.env.ROOM_DESIGN_LUMEN_CENTER_ENABLED === "1";
  return process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_LUMEN_CENTER_PREVIEW === "1";
}

export function isLumenCatalogImage(source: string) {
  return /^\/catalog-brand-photos\/lumen-center\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(source);
}

export function lumenFurnitureProduct(item: LumenProduct, price: number): FurnitureCatalogProduct {
  const base = item.variants[0];
  return {
    id: `lumen-center:${item.id}`,
    source: "lumen-center",
    sourceId: item.id,
    hasModel3D: Boolean(item.modelArchive),
    brand: "Lumen Center",
    collection: item.collection,
    name: `${lumenProductTypes[item.type].name} ${item.model}`,
    article: base.sku,
    image: item.image,
    images: [item.image],
    url: item.official,
    price,
    oldPrice: 0,
    available: false,
    category: "Освещение",
    subtype: lumenProductTypes[item.type].label,
    color: base.finish,
    material: "",
    widthMm: null,
    depthMm: null,
    heightMm: null,
    description: item.description,
    parameters: base.specs,
  };
}
