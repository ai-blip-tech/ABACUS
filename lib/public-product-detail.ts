import { copenhagenPriceLookup } from "./copenhagen-prices.ts";
import { previousLightingCard, isLightingBrand, lightingDimensions, lightingModel, loadLightingBrand } from "./lighting-source";
import "server-only";
import {catalogFactoryPriceEur,fugaRetailQuote} from "./fuga-catalog-price";
import { headers } from "next/headers";
import { isNorrConfiguratorHost } from "./configurator-account";
import { saloniModelName } from "./saloni-mega-model-names";
import { saloniSlug } from "./saloni-brand";
import { loadCaliaItaliaCatalog, loadCaliaItaliaSelection } from "./calia-italia-source";
import { loadCattelanCatalog, loadCattelanSelection } from "./cattelan-italia-source";
import { loadWendelboCatalog, loadWendelboSelection } from "./wendelbo-source";
import { loadGiovannettiCatalog, loadGiovannettiSelection } from "./giovannetti-source";
import { loadNaturedesignCatalog, loadNaturedesignSelection } from "./naturedesign-source";
import { loadSaloniCatalog, loadSaloniSelection } from "./saloni-source";
import { loadFurnitureCatalog } from "./furniture-catalog";
import { findPublicCeramicProduct } from "./public-ceramic-catalog";
import { loadLumenCenterCatalog, lumenRetailQuote, lumenProduct } from "./lumen-center-source";
import { loadLaudarteCatalog, laudarteRetailQuote, laudarteProduct } from "./laudarte-source";
import { loadUnitedAlabasterCatalog, unitedAlabasterRetailQuote, unitedAlabasterProduct } from "./united-alabaster-source";
import { laudarteFinishes } from "./laudarte-catalog";
import { catalogFactoryBaseSelection, catalogFactoryVariant, catalogMatrixVariants, lumenProductVariants, publicProductVariants } from "./public-product-variants";
import { fugaCatalogGroup, fugaCatalogMember } from "./fuga-catalog-groups";
import { fugaEditorialDescription } from "./fuga-editorial-description";
import { previewCatalogSelectionPrice } from "./preview-catalog-retail";
import { publicProductByRoute } from "./public-catalog";

export async function loadPublicProductDetail(source:string,id:string,variantId?:string,fabric?:string){
 if(source==="calia-italia"){
  const caliaItalia=await loadCaliaItaliaSelection(decodeURIComponent(id),variantId);
  if(!caliaItalia)return null;
  const {item,variant,product}=caliaItalia;
  return {...product,caliaItalia,naturedesign:undefined,variant:undefined,laudarte:undefined,unitedAlabaster:undefined,local:undefined,selection:undefined,
   catalog:await loadCaliaItaliaCatalog(),card:product,alias:false,customFinish:false,variants:catalogMatrixVariants(product,item.variants,variant.id)};
 }
 if (source === "cattelan-italia") {
  const cattelan = await loadCattelanSelection(id, variantId);
  if (!cattelan) return null;
  const { product, variant, variants } = cattelan;
  return {
   ...product, cattelan, naturedesign: undefined, caliaItalia: undefined, variant: undefined,
   laudarte: undefined, unitedAlabaster: undefined, local: undefined, selection: undefined,
   catalog: await loadCattelanCatalog(), card: product, alias: false, customFinish: false,
   variants: catalogMatrixVariants(product, variants, variant.id),
  };
 }
 if (source === "wendelbo") {
  const wendelbo = await loadWendelboSelection(decodeURIComponent(id), variantId);
  if (!wendelbo) return null;
  const { variant, product, variants } = wendelbo;
  return {
   ...product, wendelbo, naturedesign: undefined, caliaItalia: undefined, variant: undefined,
   laudarte: undefined, unitedAlabaster: undefined, local: undefined, selection: undefined,
   catalog: await loadWendelboCatalog(), card: product, alias: false, customFinish: false,
   variants: variant ? catalogMatrixVariants(product, variants, variant.id) : publicProductVariants(product, []),
  };
 }
 if (source === "giovannetti") {
  const giovannetti = await loadGiovannettiSelection(decodeURIComponent(id), variantId);
  if (!giovannetti) return null;
  const { item, variant, product } = giovannetti;
  return { ...product, giovannetti, naturedesign: undefined, caliaItalia: undefined, variant: undefined,
   laudarte: undefined, unitedAlabaster: undefined, local: undefined, selection: undefined,
   catalog: await loadGiovannettiCatalog(), card: product, alias: false, customFinish: false,
   variants: catalogMatrixVariants(product, item.variants, variant.id) };
 }
 if(source==="naturedesign"){
  const naturedesign=await loadNaturedesignSelection(decodeURIComponent(id),variantId);
  if(!naturedesign)return null;
  const {item,variant,product}=naturedesign;
  return {...product,naturedesign,caliaItalia:undefined,variant:undefined,laudarte:undefined,unitedAlabaster:undefined,local:undefined,selection:undefined,
   catalog:await loadNaturedesignCatalog(),card:product,alias:false,customFinish:false,variants:catalogMatrixVariants(product,item.variants,variant.id)};
 }
 if(source===saloniSlug){
  const saloni=await loadSaloniSelection(decodeURIComponent(id),variantId,fabric);
  if(!saloni)return null;
  const {product:original,options,variant,item}=saloni;
  const mega=isNorrConfiguratorHost((await headers()).get('host'));
  const name=saloniModelName(item.id,item.name,mega);
  const product=mega ? {...original,name:`${item.label ?? 'Диван'} ${name}`,brand:'MEGA'} : original;
  const variants=variant
   ? {...catalogMatrixVariants(product,options,variant.id),configurations:undefined}
   : publicProductVariants(product,[]);
  return {...product,saloni,naturedesign:undefined,caliaItalia:undefined,variant:undefined,laudarte:undefined,unitedAlabaster:undefined,local:undefined,
   selection:undefined,catalog:await loadSaloniCatalog(),card:product,alias:false,customFinish:false,variants};
 }
 // Keep links to the earlier per-code Vibia cards usable.
 const legacy = source === "vibia" && /^(.+)-(\d{4})$/.exec(id);
 if (legacy) {
  id = legacy[1];
  variantId ??= legacy[2];
 }
 const previous = previousLightingCard(source, id);
 if (previous) {
  id = previous.id;
  variantId ??= previous.sku;
 }
 const products=isLightingBrand(source)?await loadLightingBrand(source):source==="lumen-center"?await loadLumenCenterCatalog():source==="laudarte"?await loadLaudarteCatalog():source==="united-alabaster"?await loadUnitedAlabasterCatalog():(await loadFurnitureCatalog()).products;
 const product=publicProductByRoute(products,decodeURIComponent(source),decodeURIComponent(id));
 if(!product){
  const ceramic=source==="norrmobler" && /^\d{1,20}$/.test(id) ? await findPublicCeramicProduct(id) : undefined;
  return ceramic ? {ceramic} : null;
 }
 const laudarte=product.source==="laudarte"?laudarteProduct(product.sourceId):undefined;
 const unitedAlabaster=product.source==="united-alabaster"?unitedAlabasterProduct(product.sourceId):undefined;
 const local=product.source==="lumen-center"?lumenProduct(product.sourceId):laudarte??unitedAlabaster??lightingModel(product.source,product.sourceId);
 if(local){
  const selection=variantId?local.variants.find(option=>option.sku===variantId):local.variants[0];
  if(!selection)return null;
  const cover = isLightingBrand(source) ? {...lightingDimensions(selection),image:selection.image || local.image,images:(source === "101-copenhagen" ? selection.mainPhotos : local.mainPhotos) ?? []} : unitedAlabaster && selection.image
   ? {image:selection.image,images:product.images.filter(image=>image!==product.image)}
   : {};
  const price = source === "101-copenhagen" ? (await copenhagenPriceLookup())(selection.sku) : product.price;
  return {...product,...cover,price,description:selection.description ?? product.description,url:selection.official ?? product.url,parameters:selection.specs,article:selection.article??selection.sku,naturedesign:undefined,caliaItalia:undefined,laudarte,unitedAlabaster,local,selection,variant:undefined,catalog:products,card:product,alias:false,customFinish:false,
   variants:lumenProductVariants(product,local,selection.sku)};
 }
 const card=fugaCatalogMember(products,product) ?? product;
 const alias=card.sourceId!==product.sourceId;
 const selectedId=variantId ?? (alias ? catalogFactoryBaseSelection(product) : undefined);
 const variant=selectedId?catalogFactoryVariant(card,selectedId):undefined;
 if(selectedId&&!variant)return null;
 const published=variant&&fugaCatalogMember(products,card,variant.id);
 const selected=published||card;
 const customFinish=Boolean(variant&&!published&&fugaCatalogGroup(card));
 return {...selected,name:card.name,variant,naturedesign:undefined,caliaItalia:undefined,laudarte:undefined,unitedAlabaster:undefined,local:undefined,selection:undefined,catalog:products,card,alias,customFinish,
  description:fugaEditorialDescription(selected,products),variants:publicProductVariants(card,products,undefined,variant?.id)};
}
type CatalogDetail = Exclude<NonNullable<Awaited<ReturnType<typeof loadPublicProductDetail>>>, { ceramic: object }>;

export function catalogDetailFinishes(product: CatalogDetail, query = "") {
  const configurable = product.laudarte ?? product.unitedAlabaster;
  return configurable ? laudarteFinishes(configurable, query) : undefined;
}

export async function catalogDetailPrice(
 product: CatalogDetail, onRequest: boolean, options: { variant?: string; fabric?: string } = {},
) {
 const {source,variant,selection,unitedAlabaster,laudarte,local}=product;
 if (source === "cattelan-italia") return { retailQuote: null, configuredPrice: onRequest ? 0 : product.price };
 if (!onRequest) {
  const selectedVariant = options.variant ?? (selection && selection.sku !== local?.variants[0]?.sku ? selection.sku : variant?.id);
  const published = await previewCatalogSelectionPrice(product, { variant: selectedVariant, fabric: options.fabric });
  if (published !== undefined) return {retailQuote:null,configuredPrice:published};
 }
 const priceEur = catalogFactoryPriceEur(variant?.id ?? catalogFactoryBaseSelection(product));
 const lightingQuote = unitedAlabaster ? unitedAlabasterRetailQuote : laudarte ? laudarteRetailQuote : lumenRetailQuote;
 const retailQuote = isLightingBrand(source) ? null : selection ? await lightingQuote(selection.sku) : priceEur === undefined ? null : await fugaRetailQuote(priceEur);
 const priceRub = isLightingBrand(source) ? product.price : local || variant || priceEur !== undefined ? retailQuote?.rubles ?? 0 : product.price;
 const configuredPrice = onRequest ? 0 : priceRub;
 return {retailQuote,configuredPrice};
}
