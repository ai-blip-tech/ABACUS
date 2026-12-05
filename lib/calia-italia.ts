export const caliaItaliaSlug = "calia-italia";

export function caliaItaliaPublished() {
  return process.env.ROOM_DESIGN_CALIA_ITALIA_ENABLED === "1";
}

export function caliaItaliaPreviewEnabled() {
  return !caliaItaliaPublished() && process.env.ROOM_DESIGN_CALIA_ITALIA_PREVIEW === "1";
}

export function caliaItaliaCatalogEnabled() {
  return caliaItaliaPublished() || caliaItaliaPreviewEnabled();
}

export function isCaliaItaliaCatalogImage(path: string) {
  return caliaItaliaCatalogEnabled() && /^\/catalog-brand-photos\/calia-italia\/[a-z0-9-]+\/main-\d+\.webp$/.test(path);
}
