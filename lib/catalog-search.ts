type SearchProduct={variantCodes?: string[];name:string;article:string;brand:string;subtype:string;color:string;material:string};
const normalize=(value:string)=>value.toLocaleLowerCase("ru-RU").replace(/ё/g,"е").replace(/\s+/g," ").trim();

export function matchesCatalogSearch(product:SearchProduct,query:string) {
  const haystack=normalize(`${product.name} ${product.article} ${product.brand} ${product.subtype} ${product.color} ${product.material} ${product.variantCodes?.join(" ") ?? ""}`);
  return normalize(query).split(" ").every(token=>haystack.includes(token));
}

export const catalogArticleKey = (value: string) => normalize(value).replace(/\s+/g, "").replace(/[‐‑–—]/g, "-");

export function matchesCatalogProductSearch(product: Pick<SearchProduct, "name" | "article" | "variantCodes">, query: string) {
  const name = normalize(product.name);
  const article = catalogArticleKey(query);
  return normalize(query).split(" ").every(token => name.includes(token)) ||
    [product.article, ...(product.variantCodes ?? [])].some(code => catalogArticleKey(code).includes(article));
}

export function catalogDiscount(product:{price:number;oldPrice:number}) {
  return Number.isFinite(product.price)&&Number.isFinite(product.oldPrice)&&product.price>0&&product.oldPrice>product.price ? (product.oldPrice-product.price)/product.oldPrice : 0;
}
