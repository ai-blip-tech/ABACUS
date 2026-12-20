import type { FurnitureCatalogProduct } from "./furniture-catalog";

export const bmHome = "BM Home";
export const bmHomeLogo = "/catalog-brands/bm-home.svg";

export function carpetBrand(value: string) {
  return /^(?:norr?[ _-]+carpets|bm[ _-]*home)$/i.test(value.trim()) ? bmHome : value;
}

// Also used when reading snapshots saved before the brand was renamed.
export function normalizeCarpetProduct(product: FurnitureCatalogProduct): FurnitureCatalogProduct {
  if (product.source !== "norrmobler" || carpetBrand(product.brand ?? "") !== bmHome) return product;
  return {
    ...product,
    brand: bmHome,
    manufacturer: bmHome,
    parameters: product.parameters.map(param => ({ ...param, value: carpetBrand(param.value) })),
  };
}
