import "server-only";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type CattelanOption = {
  id: string;
  article: string;
  size: string;
  dimensions: (number | null)[];
  finish: string;
  unit?: string;
};

export type CattelanItem = {
  id: string;
  name: string;
  label: string;
  type: string;
  subtype: string;
  collection: string;
  official: string;
  main: string[];
  photos: string[];
  description: string;
  designer?: string;
  technical?: string;
  editorial?: string;
  options: CattelanOption[];
};

type CattelanCatalog = {
  brand: { hero: string; heroAlt: string; history: string; featured: string[] };
  products: CattelanItem[];
};

// The catalog is verified during import and in the release smoke checks.
// Loading it as data keeps its thousands of variants out of TypeScript inference.
export const cattelanCatalog: CattelanCatalog = JSON.parse(
  readFileSync(resolve(process.cwd(), "lib", "cattelan-italia-products.json"), "utf8"),
);
