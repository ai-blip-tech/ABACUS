import descriptions from "./fuga-editorial-descriptions.json";
import type { FurnitureCatalogProduct } from "./furniture-catalog";

type FugaDescription = { id: string; text: string; previewOnly?: boolean };
const byArticle: Readonly<Record<string, FugaDescription>> = descriptions;

export function fugaEditorialDescription(product: FurnitureCatalogProduct, catalog: FurnitureCatalogProduct[]) {
  if (product.brand !== "FUGA" || product.source !== "norrmobler" || process.env.ROOM_DESIGN_FUGA_EDITORIAL === "off") {
    return product.description;
  }
  const entry = byArticle[product.article];
  if (!entry || entry.id !== product.sourceId || (entry.previewOnly && process.env.NODE_ENV !== "development")) {
    return product.description;
  }
  const ambiguous = catalog.some(candidate =>
    candidate !== product && candidate.brand === "FUGA" && candidate.article === product.article
  );
  return ambiguous ? product.description : entry.text;
}
