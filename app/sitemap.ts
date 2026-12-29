import { publicOrigin } from "@/lib/public-seo";
import type {MetadataRoute} from "next";
import {headers} from "next/headers";
import {connection} from "next/server";
import {caliaItaliaPreviewEnabled,caliaItaliaPublished,caliaItaliaSlug} from "@/lib/calia-italia";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {mergeFugaCatalogCards} from "@/lib/fuga-catalog-groups";
import {publicProductHref} from "@/lib/public-catalog";
import {ceramicBrandProfiles} from "@/lib/ceramic-brands";
import {publicBrandDirectory} from "@/lib/public-brand-profiles";
import {saloniPublished,saloniSlug} from "@/lib/saloni-brand";
import {catalogCollectionHref,catalogCollectionsHref,catalogCollectionSiteMode,visibleEditorialCollections} from "@/lib/editorial-catalog-collections";
import {resolveEditorialCollection} from "@/lib/editorial-catalog-source";
import {publicDesignerCards,publicDesignerProfile} from "@/lib/public-designers";
import {cattelanPublished, cattelanSlug} from "@/lib/cattelan-italia";
import {wendelboPublished} from "@/lib/wendelbo";
import {previewTemplates} from "@/lib/templates/registry";

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 await connection();
 const paths = ["/", "/catalog", "/catalog?type=porcelain", "/catalog/brands", "/templates", "/pricing"];
 if (!caliaItaliaPreviewEnabled()) paths.push("/designers");
 const staticPages: MetadataRoute.Sitemap = paths.map(path => ({url: publicOrigin + path, changeFrequency: "daily", priority: path === "/" ? 1 : .8}));
 for (const template of previewTemplates) staticPages.push({url: publicOrigin + "/templates/" + template.slug});
 for (const card of publicDesignerCards()) {
  const segments = /^\/catalog\/brands\/([^/]+)\/designers\/([^/]+)$/.exec(card.href);
  if (!segments) continue;
  const profile = publicDesignerProfile(segments[1],segments[2]);
  if (profile && !profile.previewOnly) staticPages.push({url: publicOrigin + profile.href});
 }
 for(const [slug,profile] of Object.entries(ceramicBrandProfiles)){
  if(!profile.previewOnly) staticPages.push({url:publicOrigin+`/catalog/brands/${slug}`,changeFrequency:"daily",priority:.75});
 }
 try{
  const catalog=await loadFurnitureCatalog();
  const products=catalog.products.filter(product=>(product.source!==caliaItaliaSlug||caliaItaliaPublished())
   &&(product.source!==saloniSlug||saloniPublished()) && (product.source!=="wendelbo"||wendelboPublished())
   && (product.source!==cattelanSlug||cattelanPublished()));
  const brands=[...publicBrandDirectory(products).keys()].filter(slug=>(slug!==saloniSlug||saloniPublished()) && (slug!=="wendelbo"||wendelboPublished()) && (slug!==cattelanSlug||cattelanPublished()));
  const collectionPages: MetadataRoute.Sitemap = catalogCollectionSiteMode((await headers()).get("host")) === "public"
   ? (await Promise.all(visibleEditorialCollections("public").map(async collection => {
     const { cards, excluded } = await resolveEditorialCollection(collection, products);
     return cards.length && !excluded.length ? [{url:publicOrigin+catalogCollectionHref(collection.slug),changeFrequency:"weekly" as const,priority:.7}] : [];
    }))).flat()
   : [];
  if (collectionPages.length) collectionPages.unshift({url:publicOrigin+catalogCollectionsHref,changeFrequency:"weekly",priority:.75});
  return [...staticPages,...collectionPages,...brands.map(slug=>({url:publicOrigin+`/catalog/brands/${slug}`,changeFrequency:"daily" as const,priority:.75})),...mergeFugaCatalogCards(products).map(product=>({url:publicOrigin+publicProductHref(product),lastModified:product._updatedAt?new Date(product._updatedAt):undefined,changeFrequency:"weekly" as const,priority:.65}))];
 }catch{return staticPages;}
}
