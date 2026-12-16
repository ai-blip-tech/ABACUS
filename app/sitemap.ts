import type {MetadataRoute} from "next";
import {headers} from "next/headers";
import {connection} from "next/server";
import {caliaItaliaPublished,caliaItaliaSlug} from "@/lib/calia-italia";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {mergeFugaCatalogCards} from "@/lib/fuga-catalog-groups";
import {publicProductHref} from "@/lib/public-catalog";
import {ceramicBrandProfiles} from "@/lib/ceramic-brands";
import {publicBrandDirectory} from "@/lib/public-brand-profiles";
import {saloniPublished,saloniSlug} from "@/lib/saloni-brand";
import {catalogCollectionHref,catalogCollectionsHref,catalogCollectionSiteMode,visibleEditorialCollections} from "@/lib/editorial-catalog-collections";
import {resolveEditorialCollection} from "@/lib/editorial-catalog-source";

const origin="https://roomdesign.com.ru";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 await connection();
 const staticPages:MetadataRoute.Sitemap=["","/catalog","/catalog/brands","/templates"].map(path=>({url:origin+path,changeFrequency:"daily",priority:path===""?1:.8}));
 for(const [slug,profile] of Object.entries(ceramicBrandProfiles)){
  if(!profile.previewOnly) staticPages.push({url:origin+`/catalog/brands/${slug}`,changeFrequency:"daily",priority:.75});
 }
 try{
  const catalog=await loadFurnitureCatalog();
  const products=catalog.products.filter(product=>(product.source!==caliaItaliaSlug||caliaItaliaPublished())
   &&(product.source!==saloniSlug||saloniPublished()));
  const brands=[...publicBrandDirectory(products).keys()].filter(slug=>slug!==saloniSlug||saloniPublished());
  const collectionPages: MetadataRoute.Sitemap = catalogCollectionSiteMode((await headers()).get("host")) === "public"
   ? (await Promise.all(visibleEditorialCollections("public").map(async collection => {
     const { cards, excluded } = await resolveEditorialCollection(collection, products);
     return cards.length && !excluded.length ? [{url:origin+catalogCollectionHref(collection.slug),changeFrequency:"weekly" as const,priority:.7}] : [];
    }))).flat()
   : [];
  if (collectionPages.length) collectionPages.unshift({url:origin+catalogCollectionsHref,changeFrequency:"weekly",priority:.75});
  return [...staticPages,...collectionPages,...brands.map(slug=>({url:origin+`/catalog/brands/${slug}`,changeFrequency:"daily" as const,priority:.75})),...mergeFugaCatalogCards(products).map(product=>({url:origin+publicProductHref(product),lastModified:product._updatedAt?new Date(product._updatedAt):undefined,changeFrequency:"weekly" as const,priority:.65}))];
 }catch{return staticPages;}
}
