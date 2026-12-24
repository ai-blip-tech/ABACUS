export const giovannettiLogo = "/catalog-brand-photos/giovannetti/logo.png";

export function giovannettiCatalogEnabled() {
  return process.env.NODE_ENV === "production"
    ? process.env.ROOM_DESIGN_GIOVANNETTI_CATALOG_ENABLED === "1"
    : process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_GIOVANNETTI_CATALOG_PREVIEW === "1";
}

export function isGiovannettiCatalogImage(path: string) {
  return /^\/catalog-brand-photos\/giovannetti\/products\/[a-z0-9-]+\/[a-f0-9]{20}\.webp$/.test(path);
}
