import type {MetadataRoute} from "next";
import {connection} from "next/server";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {mergeFugaCatalogCards} from "@/lib/fuga-catalog-groups";
import {publicProductHref} from "@/lib/public-catalog";
import {publicBrandDirectory} from "@/lib/public-brand-profiles";

const origin="https://roomdesign.com.ru";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 await connection();
 const staticPages:MetadataRoute.Sitemap=["","/catalog","/catalog/brands","/templates"].map(path=>({url:origin+path,changeFrequency:"daily",priority:path===""?1:.8}));
 try{
  const{products}=await loadFurnitureCatalog(),brands=[...publicBrandDirectory(products).keys()];
  return [...staticPages,...brands.map(slug=>({url:origin+`/catalog/brands/${slug}`,changeFrequency:"daily" as const,priority:.75})),...mergeFugaCatalogCards(products).map(product=>({url:origin+publicProductHref(product),lastModified:product._updatedAt?new Date(product._updatedAt):undefined,changeFrequency:"weekly" as const,priority:.65}))];
 }catch{return staticPages;}
}
