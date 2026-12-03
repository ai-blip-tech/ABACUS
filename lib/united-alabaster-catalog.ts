import type { LaudarteFinishGroup } from "./laudarte-catalog.ts";
import type { LumenProduct } from "./lumen-center-catalog.ts";

export type UnitedAlabasterProduct = LumenProduct & {
  editorialDescription?: string;
  finishGroups?: LaudarteFinishGroup[];
  technicalDrawing?: string;
  photoNote?: string;
};

export function unitedAlabasterCatalogEnabled() {
  return process.env.NODE_ENV === "production"
    ? process.env.ROOM_DESIGN_UNITED_ALABASTER_ENABLED === "1"
    : process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_UNITED_ALABASTER_PREVIEW === "1";
}

export function isUnitedAlabasterCatalogImage(source: string) {
  return /^\/catalog-brand-photos\/united-alabaster\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(source);
}
