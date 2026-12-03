export const naturedesignWebsite = "https://naturedesign.com/en";

export function naturedesignEnabled() {
  return process.env.NODE_ENV === "production"
    ? process.env.ROOM_DESIGN_NATUREDESIGN_ENABLED === "1"
    : process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_NATUREDESIGN_PREVIEW === "1";
}

export function naturedesignCatalogEnabled() {
  if (!naturedesignEnabled()) return false;
  return process.env.NODE_ENV === "production"
    ? process.env.ROOM_DESIGN_NATUREDESIGN_CATALOG_ENABLED === "1"
    : process.env.ROOM_DESIGN_NATUREDESIGN_CATALOG_PREVIEW === "1";
}

export function isNaturedesignCatalogImage(path: string) {
  return /^\/brands\/naturedesign\/products\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(path);
}
