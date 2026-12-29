import {ceramicProductPhotos} from "@/lib/ceramic-factory-photos";
import {tileDesigns} from "@/lib/tile-design";
import {publicCatalogImageResponse} from "@/lib/public-catalog-image";
import {publicBrandProfile, publicBrandLogo} from "@/lib/public-brand-profiles";
import {publicBrandSlug} from "@/lib/public-catalog";
import {catalogDetailFinishes, catalogDetailPrice, loadPublicProductDetail} from "@/lib/public-product-detail";
import {ceramicProductDetails} from "@/lib/public-ceramic-catalog";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const factory = params.get("factory");
  if (factory) {
    const slug = publicBrandSlug(factory);
    const info = publicBrandProfile(slug);
    return Response.json({
      name: info?.displayName || factory, logo: publicBrandLogo(slug) || "",
      origin: info?.origin || [], intro: info?.intro || "", hero: info?.hero,
    });
  }
  const href = params.get("href") || "";
  const path = /^\/catalog\/products\/([a-z0-9-]+)\/([^/?#]+)(?:\?[^#]*)?$/i.exec(href);
  if (!path) return new Response(null, {status:400});
  const options = new URL(href, request.url).searchParams;
  const product = await loadPublicProductDetail(path[1], decodeURIComponent(path[2]),
    options.get("variant") ?? undefined, options.get("fabric") ?? undefined);
  if (!product) return new Response(null, {status:404});
  if (product.ceramic && params.has("interior")) {
    const src=ceramicProductPhotos(product.ceramic).interiors[0];
    if(!src || !src.startsWith("https://"))return new Response(null,{status:404});
    return publicCatalogImageResponse(src);
  }
  const finishes = product.ceramic ? undefined : catalogDetailFinishes(product, options.get("finishes") || "");
  const photo = product.ceramic ? product.ceramic.image : finishes?.image || product.selection?.image || product.image;
  if (params.has("photo")) return publicCatalogImageResponse(photo);
  const image = /^\/(?!\/)/.test(photo) ? photo : "/favorites/specification/item?photo=1&href=" + encodeURIComponent(href);
  if (product.ceramic) {
    const {name, brand, article} = product.ceramic;
    const {dimensions, finish, price} = ceramicProductDetails(product.ceramic);
    const photos=ceramicProductPhotos(product.ceramic);
    const src=photos.interiors[0];
    const interior=src && (/^\/(?!\/)/.test(src)?src:"/favorites/specification/item?interior=1&href="+encodeURIComponent(href));
    const design=tileDesigns(product.ceramic).filter(v=>v!=="Неизвестное свойство").join(", ");
    return Response.json({name,brand,article,image,dimensions,finish,price,unit:"1 м²",design,interior,collection:photos.collection});
  }
  const {name, brand, article, selection, variants} = product;
  const {configuredPrice} = await catalogDetailPrice(product, Boolean(finishes?.query), {
    variant: options.get("variant") ?? undefined,
    fabric: options.get("fabric") ?? undefined,
  });
  const fabric = "saloni" in product ? product.saloni?.selectedFabric : undefined;
  return Response.json({
    name, brand, article:article || selection?.sku, price:configuredPrice,
    image,
    dimensions:selection?.specs.find(spec => spec.name === "Размеры")?.value || variants.current.dimensions,
    version:selection ? variants.current.finish : "",
    finish:[selection ? "" : variants.current.finish, fabric, finishes?.label].filter(Boolean).join(" · ") || product.material,
  });
}
