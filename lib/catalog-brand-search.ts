import { normalizeCatalogText } from "./public-catalog.ts";

const normalizeBrand = (value: string) => normalizeCatalogText(value.toLocaleLowerCase("ru").replaceAll("ø", "o"));

export function matchesBrandName(name: string, query: string) {
  if (!query.trim()) return true;
  const terms = normalizeBrand(query).split(" ").filter(Boolean);
  const normalized = normalizeBrand(name);
  return terms.length > 0 && terms.every(term => normalized.includes(term));
}
