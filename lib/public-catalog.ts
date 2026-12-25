import {matchesCatalogType} from "./catalog-filter.ts";
import {furnitureCatalogCategories} from "./furniture-catalog-options.ts";
import type {FurnitureCatalogProduct,FurnitureCatalogSource} from "./furniture-catalog";

const latinBrandSlugs:Record<string,string>={
  "tradition":"andtradition",
  "acf oggetti d arte firenze":"acf",
  "fuga":"fuga",
  "leve home":"leve-home",
  "norr møbler":"norr-mobler",
  "norr carpets":"bm-home",
  "nor carpets":"bm-home",
  "bm home":"bm-home",
  "seyvaa paris":"seyvaa-paris",
  "mobliberica":"mobliberica",
  "giovannetti collezioni":"giovannetti",
  "вендельбо":"wendelbo",
};

export const normalizeCatalogText=(value:string)=>value.toLocaleLowerCase("ru-RU").replace(/ё/g,"е").replace(/[^a-zа-я0-9ø]+/g," ").trim();
export function publicBrandSlug(name:string){
 const normalized=normalizeCatalogText(name);
 return latinBrandSlugs[normalized]||normalized.replaceAll(" ","-");
}
export const publicBrandHref=(brand:string)=>`/catalog/brands/${encodeURIComponent(publicBrandSlug(brand))}`;
export const publicProductHref=(product:Pick<FurnitureCatalogProduct,"source"|"sourceId">)=>`/catalog/products/${product.source}/${encodeURIComponent(product.sourceId)}`;

export const publicFurnitureCategories=[
    ...furnitureCatalogCategories.filter(({type})=>!["technical_light","porcelain","sanitary"].includes(type)),
    {type:"bar_stool",name:"Барный стул",icon:"stool"},
    {type:"bench",name:"Скамья",icon:"stool"},
    {type:"daybed",name:"Кушетка",icon:"sofa"},
    {type:"mirror",name:"Зеркало",icon:"decor"},
    {type:"screen",name:"Ширма",icon:"decor"},
    {type:"wall_storage",name:"Настенная секция",icon:"cabinet"},
    {type:"living_system",name:"Модульная система",icon:"cabinet"},
    {type:"kitchen_accessory",name:"Аксессуар для кухни",icon:"decor"},
    {type:"pet_bed",name:"Лежанка для собаки",icon:"decor"},
    {type:"vase",name:"Ваза",icon:"decor"},
 ] as const;

export function publicProductType(product:FurnitureCatalogProduct){
 return publicFurnitureCategories.find(({type})=>matchesCatalogType(product,type,product._trail||""))||null;
}

export function publicBrandProducts(products:FurnitureCatalogProduct[],slug:string){
 return products.filter(product=>publicBrandSlug(product.brand)===slug);
}

export function publicProductByRoute(products:FurnitureCatalogProduct[],source:string,id:string){
 return products.find(product=>product.source===source as FurnitureCatalogSource&&product.sourceId===id)||null;
}

export function publicBrandTypes(products:FurnitureCatalogProduct[]){
 return publicFurnitureCategories.map(category=>({
  ...category,
  count:products.filter(product=>matchesCatalogType(product,category.type,product._trail||"")).length,
 })).filter(category=>category.count>0);
}

export function safeCatalogReturn(value:string|undefined,brand:string){
 const brandHref=publicBrandHref(brand);
 return value?.startsWith(`${brandHref}?`) ? value : brandHref;
}
