import { CATALOG_TRY_ON_QUERY_PARAMETER } from "./norr-product-handoff";

export function catalogTryOnHref({ source, studioId, variant, finishes }: {
  source: string;
  studioId: string;
  variant?: string;
  finishes?: string;
}) {
  const query = new URLSearchParams({ studioMode: "image", [CATALOG_TRY_ON_QUERY_PARAMETER]: studioId });
  if (source === "laudarte" || source === "united-alabaster" || source === "naturedesign" || source === "calia-italia") {
    if (variant) query.set("tryVariant", variant);
    if (finishes) query.set("tryFinishes", finishes);
  }
  return `/?${query}#студия`;
}
