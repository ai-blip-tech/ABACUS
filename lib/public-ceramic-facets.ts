import { normalizeCatalogTypeText } from "./catalog-filter.ts";

export const ceramicFacetLabels = {
  tileTypes: "Тип плитки",
  finishes: "Поверхность",
  thicknesses: "Толщина",
  slipRatings: "Противоскольжение",
} as const;

export type CeramicFacet = keyof typeof ceramicFacetLabels;
export const ceramicFacetKeys = Object.keys(ceramicFacetLabels) as CeramicFacet[];
export type CeramicFacetValues = Record<CeramicFacet, string[]>;

type Tile = { subtype: string; heightMm: number | null; parameters: { name: string; value: string }[] };

export function ceramicFacetValues(tile: Tile) {
  const parameter = (name: string) => tile.parameters.find(field => field.name === name)?.value.trim() ?? "";
  const type = parameter("Тип") || tile.subtype;
  const slip = parameter("Сопротивление скольжению").toUpperCase();
  return {
    tileTypes: type === "Цементая плитка" ? "Цементная плитка" : type,
    finishes: parameter("Тип поверхности"),
    thicknesses: tile.heightMm && tile.heightMm > 0 ? String(tile.heightMm) : "",
    slipRatings: /^R(?:9|1[0-3])$/.test(slip) ? slip : "",
  };
}

export function collectCeramicFacets(values: ReturnType<typeof ceramicFacetValues>[]): CeramicFacetValues {
  const select = (key: CeramicFacet) => [...new Set(values.map(value => value[key]).filter(Boolean))]
    .sort((a, b) => key === "thicknesses" ? Number(a) - Number(b) : a.localeCompare(b, "ru", { numeric: true }));
  return { tileTypes: select("tileTypes"), finishes: select("finishes"), thicknesses: select("thicknesses"), slipRatings: select("slipRatings") };
}

export function matchesCeramicFacets(selected: CeramicFacetValues, tile: Tile) {
  const values = ceramicFacetValues(tile);
  return ceramicFacetKeys.every(key => !selected[key].length || selected[key].some(value =>
    normalizeCatalogTypeText(value) === normalizeCatalogTypeText(values[key])));
}
