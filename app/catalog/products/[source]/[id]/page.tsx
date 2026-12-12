import {headers} from "next/headers";
import {isNorrConfiguratorHost} from "@/lib/configurator-account";
import {saloniModelName} from "@/lib/saloni-mega-model-names";
import { SiteAccountControl } from "@/app/site-account";
import type {Metadata} from "next";
import Link from "next/link";
import {notFound,permanentRedirect} from "next/navigation";
import {catalogHasModel3D} from "@/lib/catalog-model3d";
import {fugaEditorialDescription} from "@/lib/fuga-editorial-description";
import {fugaProductGallery} from "@/lib/fuga-product-galleries";
import {catalogFactoryPriceEur,fugaRetailQuote} from "@/lib/fuga-catalog-price";
import {fugaCatalogGroup,fugaCatalogMember} from "@/lib/fuga-catalog-groups";
import {editorialProductCollectionReturn} from "@/lib/editorial-catalog-collections";
import {caliaItaliaPreviewEnabled} from "@/lib/calia-italia";
import {loadCaliaItaliaCatalog,loadCaliaItaliaSelection} from "@/lib/calia-italia-source";
import {loadNaturedesignCatalog,loadNaturedesignSelection} from "@/lib/naturedesign-source";
import {saloniPreview,saloniPublished,saloniSlug} from "@/lib/saloni-brand";
import {loadSaloniCatalog,loadSaloniSelection} from "@/lib/saloni-source";
import {loadFurnitureCatalog,type FurnitureCatalogProduct} from "@/lib/furniture-catalog";
import {loadLumenCenterCatalog,lumenProduct,lumenRetailQuote} from "@/lib/lumen-center-source";
import {loadLaudarteCatalog,laudarteProduct,laudarteRetailQuote} from "@/lib/laudarte-source";
import {loadUnitedAlabasterCatalog,unitedAlabasterProduct,unitedAlabasterRetailQuote} from "@/lib/united-alabaster-source";
import {laudarteFinishes} from "@/lib/laudarte-catalog";
import {publicBrandProfile} from "@/lib/public-brand-profiles";
import {publicCatalogDesigner,publicDesignerProfile} from "@/lib/public-designers";
import {publicBrandHref,publicBrandSlug,publicProductByRoute,publicProductHref,publicProductType,safeCatalogReturn} from "@/lib/public-catalog";
import {publicCollectionProducts} from "@/lib/public-product-collection";
import {catalogFactoryBaseSelection,catalogFactoryVariant,catalogMatrixVariants,lumenProductVariants,publicProductVariants} from "@/lib/public-product-variants";
import CatalogProductActions from "../../../catalog-product-actions";
import CatalogProductOptions from "../../../catalog-product-options";
import ProductPhotoSlider from "../../../product-photo-slider";
import ProductFactoryPhotos from "../../../product-factory-photos";
import ProductModelRequest from "../../../product-model-request";
import CatalogProductShelf, {type ShelfProduct} from "../../../catalog-product-shelf";
import RecentlyViewedProducts from "../../../recently-viewed-products";
import CollectionBackLink from "../../../collections/collection-back-link";

type PageProps={params:Promise<{source:string;id:string}>;searchParams:Promise<{from?:string|string[];variant?:string|string[];finishes?:string|string[];fabric?:string|string[]}>};
const collectionShelfSize = 12;

function shelfProduct(product: FurnitureCatalogProduct): ShelfProduct {
 return {href:publicProductHref(product),name:product.name,image:product.image,brand:product.brand,article:product.article};
}

async function productData(source:string,id:string,variantId?:string,fabric?:string){
 if(source==="calia-italia"){
  const caliaItalia=await loadCaliaItaliaSelection(decodeURIComponent(id),variantId);
  if(!caliaItalia)return null;
  const {item,variant,product}=caliaItalia;
  return {...product,caliaItalia,naturedesign:undefined,variant:undefined,laudarte:undefined,unitedAlabaster:undefined,local:undefined,selection:undefined,
   catalog:await loadCaliaItaliaCatalog(),card:product,alias:false,customFinish:false,variants:catalogMatrixVariants(product,item.variants,variant.id)};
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
 const products=source==="lumen-center"?await loadLumenCenterCatalog():source==="laudarte"?await loadLaudarteCatalog():source==="united-alabaster"?await loadUnitedAlabasterCatalog():(await loadFurnitureCatalog()).products;
 const product=publicProductByRoute(products,decodeURIComponent(source),decodeURIComponent(id));
 if(!product)return null;
 const laudarte=product.source==="laudarte"?laudarteProduct(product.sourceId):undefined;
 const unitedAlabaster=product.source==="united-alabaster"?unitedAlabasterProduct(product.sourceId):undefined;
 const local=product.source==="lumen-center"?lumenProduct(product.sourceId):laudarte??unitedAlabaster;
 if(local){
  const selection=variantId?local.variants.find(option=>option.sku===variantId):local.variants[0];
  if(!selection)return null;
  const cover = unitedAlabaster && selection.image
   ? {image:selection.image,images:product.images.filter(image=>image!==product.image)}
   : {};
  return {...product,...cover,article:selection.article??selection.sku,naturedesign:undefined,caliaItalia:undefined,laudarte,unitedAlabaster,local,selection,variant:undefined,catalog:products,card:product,alias:false,customFinish:false,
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
export async function generateMetadata({params,searchParams}:PageProps):Promise<Metadata>{const[{source,id},query]=await Promise.all([params,searchParams]),product=await productData(source,id,typeof query.variant==="string"?query.variant:undefined);if(!product)return{};const canonical=`https://roomdesign.com.ru${publicProductHref(product.card)}`;return{title:`${product.name} ${product.article?`— ${product.article} `:""}| Room Design`,description:product.description||`${product.name} от ${product.brand} в каталоге Room Design.`,alternates:{canonical},robots:(product.caliaItalia&&caliaItaliaPreviewEnabled()||product.source===saloniSlug&&saloniPreview()&&!saloniPublished())?{index:false,follow:false}:undefined,openGraph:{title:product.name,images:[product.image],url:canonical}};}

export default async function ProductPage({params,searchParams}:PageProps){
 const[{source,id},query]=await Promise.all([params,searchParams]);
 if((source==="naturedesign" || source==="calia-italia" || source===saloniSlug) && (query.finishes!==undefined || Array.isArray(query.variant)))notFound();
 if(source===saloniSlug && Array.isArray(query.fabric))notFound();
 if((source==="lumen-center" || source==="laudarte" || source==="united-alabaster") && Array.isArray(query.variant))notFound();
 const product=await productData(source,id,typeof query.variant==="string"?query.variant:undefined,
  typeof query.fabric==="string"?query.fabric:undefined);
 if(!product)notFound();
 const {variant,naturedesign,caliaItalia,laudarte,unitedAlabaster,local,selection,card,alias,customFinish}=product;
 const matrixProduct=naturedesign??caliaItalia;
 const saloni = "saloni" in product ? product.saloni : undefined;
 const saloniFabric = !!saloni?.variant?.finish;
 const saloniFinishQuery = saloni?.selectedFabric ? new URLSearchParams({fabric:saloni.selectedFabric}).toString() : undefined;
 const configurable=laudarte??unitedAlabaster;
 const finishes=configurable ? laudarteFinishes(configurable,typeof query.finishes==="string"?query.finishes:"") : undefined;
 const requestedReturn=typeof query.from==="string"?query.from:undefined;
 const collectionReturn=editorialProductCollectionReturn(requestedReturn,card.id);
 const type=publicProductType(product),from=collectionReturn??safeCatalogReturn(requestedReturn,product.brand);
 if(alias){
  const target=product.variants.current.href;
  permanentRedirect(typeof query.from==="string"?`${target}${target.includes("?")?"&":"?"}from=${encodeURIComponent(from)}`:target);
 }
 const grouped=fugaCatalogGroup(card);
 const customConfiguration=customFinish || Boolean(variant&&!grouped);
 const selectedCatalogVariant=matrixProduct?.variant.id??saloni?.variant?.id??selection?.sku??variant?.id??(grouped?catalogFactoryBaseSelection(product):undefined);
 const upholstered=["sofa","bed","ottoman","armchair","chair","bench","bar-stool"].some(kind=>kind===type?.type)
  || /^(?:Кресло|Стул|Пуф|Банкетка)\s/i.test(product.name);
 const hasModel = catalogHasModel3D(product);
 const modelStatus = hasModel ? "Есть у поставщика" : "Не указано поставщиком";
 const priceEur = catalogFactoryPriceEur(variant?.id ?? catalogFactoryBaseSelection(product));
 const lightingQuote = unitedAlabaster ? unitedAlabasterRetailQuote : laudarte ? laudarteRetailQuote : lumenRetailQuote;
 const retailQuote = selection ? await lightingQuote(selection.sku) : priceEur === undefined ? null : await fugaRetailQuote(priceEur);
 const quote = matrixProduct ?? saloni ?? retailQuote;
 const priceRub = local || variant || priceEur !== undefined ? retailQuote?.rubles ?? 0 : product.price;
 const configuredPrice = finishes?.query ? 0 : priceRub;
 const articleLabel = customFinish || (unitedAlabaster && finishes?.query) ? "Артикул базовой модели" : "Артикул";
 const price = configuredPrice > 0 ? `${configuredPrice.toLocaleString("ru-RU")} ₽` : "Цена по запросу";
 const photos = [...new Set([finishes?.image, selection?.image, product.image, ...product.images].filter((image):image is string=>Boolean(image)))];
 const manufacturer = fugaProductGallery(product);
 const manufacturerPhotos = (matrixProduct?.item.photos ?? local?.photos ?? manufacturer?.images ?? []).filter(image => !photos.includes(image));
 const brandProfile = publicBrandProfile(publicBrandSlug(product.brand));
 const designer = publicCatalogDesigner(card);
 const caliaDesigners = caliaItalia?.item.designers.flatMap(({slug,role})=>{
  const profile=publicDesignerProfile("calia-italia",slug);
  return profile?[{...profile,creditRole:role}]:[];
 }) ?? [];
 const documents = local?.documents;
 const documentRows = [
  { name: "Размеры и комплектации", label: "Технический каталог Saloni (PDF)", href: saloni?.item.technical },
  { name: "Спецификация", label: "Спецификация Saloni (PDF)", href: saloni?.item.specification },
  { name: "Файлы 3D", label: "Архив 3D-моделей Saloni", href: saloni?.item.model },
  { name: "Производитель", label: "Модель в каталоге Saloni", href: saloni?.item.url },
  { name: "Инструкции", label: "Инструкция по монтажу", href: documents?.manual, prominent: true },
  { name: "Паспорт", label: unitedAlabaster && documents?.datasheet ? "Технический PDF семейства Moon" : "Технический паспорт производителя", href: selection?.datasheet ?? documents?.datasheet },
  ...((caliaItalia?.item.technical ?? []).map((href,index) => ({
   name:index===0?"Паспорт":"Дополнительный паспорт",label:index===0?"Технический паспорт производителя (PDF)":"Дополнительные схемы производителя (PDF)",href,prominent:false,
  }))),
  { name: "Чертежи", label: "Технические чертежи из каталога Naturedesign (PDF)", href: naturedesign?.item.technical },
  { name: "Чертёж", label: "Схема производителя", href: unitedAlabaster?.technicalDrawing },
  { name: "3D и фотометрия", label: "Архив 3D и фотометрии производителя", href: documents?.model },
  { name: "IES / LDT", label: "Фотометрические файлы IES/LDT", href: documents?.photometry },
 ];
 const compatibleProducts = local?.compatibleProducts?.flatMap(id => {
  const item = lumenProduct(id);
  return item ? [item] : [];
 });
 const collection = publicCollectionProducts(card, product.catalog);
 const collectionHref = collection && collection.products.length > collectionShelfSize
  ? `${publicBrandHref(product.brand)}?${new URLSearchParams({collection:collection.key})}#brand-catalog` : undefined;
 const current = shelfProduct(card);
 const descriptionTitle = local
  ? local.component || local.type === "accessory" ? "О комплектующей" : "О светильнике"
  : "Описание";
 const editorialDescription = naturedesign?.item.editorialDescription ?? unitedAlabaster?.editorialDescription;
 const detailRows = [
  ["Бренд",product.brand],[articleLabel,product.article],["Тип",local||matrixProduct?product.subtype:type?.name||product.subtype],
  ["Коллекция",matrixProduct?.item.collection],
  ["Габариты (Ш × Г × В)",saloni && [product.widthMm,product.depthMm,product.heightMm].some(Boolean)
   ? `${[product.widthMm,product.depthMm,product.heightMm].map(value=>value??"—").join(" × ")} мм` : undefined],
  ["Серия",laudarte?.series],
  ["Код фабрики",variant?.code],
  ["Материалы",customConfiguration||configurable||matrixProduct?undefined:product.material],["Цвет",customConfiguration||local?undefined:product.color],
  ...(matrixProduct?.variant.specs.filter(({name})=>!caliaItalia || name!=="Код комплектации").map(({name,value})=>[name,value])??[]),
  ...(selection?.specs.map(({name,value})=>[name,value])??[]),
  ...(saloni ? product.parameters.map(({name,value})=>[name,value]) : []),
 ].filter(([,value]) => Boolean(value));
 const jsonLd={"@context":"https://schema.org","@type":"Product",name:product.name,image:photos,sku:product.article||(laudarte||matrixProduct||saloni?undefined:product.sourceId),brand:{"@type":"Brand",name:product.brand},description:!variant&&product.description||undefined,offers:!saloni&&!unitedAlabaster&&!matrixProduct&&!variant&&configuredPrice>0?{"@type":"Offer",priceCurrency:"RUB",price:configuredPrice,availability:product.available?"https://schema.org/InStock":"https://schema.org/PreOrder",url:`https://roomdesign.com.ru${publicProductHref(product)}`}:undefined};
 return <main className="public-catalog-shell"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd).replaceAll("<","\\u003c")}}/>
  <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link><SiteAccountControl /></nav></header>
  <nav className="public-product-breadcrumb" aria-label="Возврат в каталог">
    {collectionReturn ? <CollectionBackLink href={collectionReturn}/> : <Link href={product.brand==="MEGA" ? "/" : from}><span aria-hidden="true">← </span>{`Вернуться в каталог ${product.brand}`}</Link>}
  </nav>
  <section className="public-product-detail">
   <div className="public-product-media">
    {photos.length
     ? <ProductPhotoSlider key={photos[0]} name={product.name} photos={photos}/>
     : <div className="public-product-slider"><div className="public-product-primary public-product-no-photo">Фото появится позже</div></div>}
    {manufacturerPhotos.length > 0 && <section id="factory-photos" className="public-product-photos">
     <h2>{`Фотографии от ${product.brand}`}</h2>
     <p>{matrixProduct ? "На фотографиях фабрики отделка и состав композиции могут отличаться от выбранной комплектации." : "На фотографиях фабрики отделка может отличаться от выбранного артикула."} {manufacturer&&<a href={manufacturer.source} target="_blank" rel="noreferrer">Модель на сайте FUGA ↗</a>}</p>
     <ProductFactoryPhotos key={product.id} name={product.name} photos={manufacturerPhotos} manufacturer={product.brand}/>
    </section>}
   </div>
   <article>
    <small><a className="public-product-brand-link" href={product.brand==="MEGA" ? "/catalog/configurator/saloni" : publicBrandHref(product.brand)}>{product.brand}</a></small>
    <h1>{product.name}</h1>
    {product.article && <p>{articleLabel}: <b>{product.article}</b></p>}
    <strong>{price}</strong>
    {matrixProduct && <span className="order">{configuredPrice ? "Наличие уточняется" : "Комплектация уточняется по заявке"}{quote?.stale && quote.effectiveDate && ` · Курс ЦБ от ${quote.effectiveDate.split("-").reverse().join(".")}`}</span>}
    {!unitedAlabaster && !matrixProduct && !saloni && <span className={!customConfiguration&&product.available?"available":"order"}>{customConfiguration?"Доступность уточняется":product.available?"В наличии":"Под заказ"}{quote?.stale && quote.effectiveDate && ` · Курс ЦБ от ${quote.effectiveDate.split("-").reverse().join(".")}`}</span>}
    {saloni && quote?.stale && quote.effectiveDate && <span className="order">{`Курс ЦБ от ${quote.effectiveDate.split("-").reverse().join(".")}`}</span>}
    <CatalogProductOptions fabric={saloniFabric && saloni ? {selected:saloni.selectedFabric,options:saloni.fabricOptions} : undefined}
     finishLabel={saloniFabric ? "Категория ткани" : undefined} hideFinish={!!saloni && !saloniFabric}
     variants={product.variants} from={from} upholstered={upholstered} lighting={!!local} namedConfigurations={!!(configurable||matrixProduct)} dimensionLabel={saloni?.variant ? "Комплектация" : naturedesign?.item.dimensionLabel} configurationOnly={naturedesign?.item.id==="stem"} finishGroups={configurable?.finishGroups} finishes={finishes?.query}/>
    {saloni?.variant && <p className="public-product-variant-note">Отделка и состав на фото могут отличаться от выбранной комплектации.</p>}
    {naturedesign && <p className="public-product-variant-note">Фото показывают модель в одной из отделок.{naturedesign.item.note && ` ${naturedesign.item.note}`}</p>}
    {caliaItalia && <p className="public-product-variant-note">Фото показывают модель в одной из комплектаций. Размеры и цена указаны для выбранной версии и категории обивки.</p>}
    {customConfiguration && <p className="public-product-variant-note">Фото и примерка показывают базовую комплектацию.</p>}
    {local?.diagram && <p className="public-product-variant-note">На изображении — чертёж фабрики.</p>}
    {unitedAlabaster && finishes?.query && <p className="public-product-variant-note">Цена выбранной отделки уточняется по заявке.</p>}
    {local && !local.diagram && <p className="public-product-variant-note">{unitedAlabaster?.photoNote ?? "Фото модели. Отделка и комплектация на снимке могут отличаться от выбранных."}</p>}
    <CatalogProductActions key={product.variants.current.href+(finishes?.query??saloniFinishQuery??"")}
     product={{name:product.name,brand:product.brand,article:product.article,articleLabel,dimensions:saloni ? [product.widthMm,product.depthMm,product.heightMm].filter(Boolean).join(" × ") : product.variants.current.dimensions,
      finish:[product.variants.current.finish,saloni?.selectedFabric,saloni?.variant?.entry.label,finishes?.label].filter(Boolean).join(" · "),construction:"",price}}
     catalog={{source:product.source,id:product.sourceId,variant:selectedCatalogVariant,finishes:finishes?.query??saloniFinishQuery,image:photos[0]??product.image,studioId:product.id}}/>
    <dl>
     <div><dt>3D-модель</dt><dd className="public-model-request-cell">
      <span className={hasModel?"public-model-available":undefined}>{modelStatus}</span>
      <ProductModelRequest key={product.variants.current.href+(finishes?.query??saloniFinishQuery??"")} product={{name:product.name,article:customConfiguration?(variant?.code||product.article):product.article,source:product.source,id:product.sourceId,variant:selectedCatalogVariant,finishes:finishes?.query??saloniFinishQuery}}/>
     </dd></div>
     {detailRows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
     {designer && <div><dt>Дизайнер</dt><dd><Link className="public-product-spec-link" href={designer.href}>{designer.name}</Link></dd></div>}
     {caliaDesigners.map(person=><div key={person.href}><dt>{person.creditRole}</dt><dd><Link className="public-product-spec-link" href={person.href}>{person.name}</Link></dd></div>)}
     {!designer && naturedesign?.item.credit && <div><dt>Дизайнер</dt><dd>{naturedesign.item.credit}</dd></div>}
     {documentRows.map(({name,label,href,prominent})=>href && <div key={name}>
      <dt>{name}</dt>
      <dd><a className={prominent?"public-product-spec-link public-product-spec-link--instruction":"public-product-spec-link"} href={href} target="_blank" rel="noreferrer">{label}</a></dd>
     </div>)}
    </dl>
    {saloni?.naturalWood && <details className="public-saloni-wood-finishes">
     <summary>{`Натуральное дерево · ${saloni.naturalWood.surface.toLowerCase()}`}</summary>
     <ul>
      {saloni.naturalWood.samples.map(sample => <li key={sample.name}>
       <img src={sample.image} alt="" width={88} height={72} loading="lazy"/>
       <span>{sample.name}</span>
      </li>)}
     </ul>
    </details>}
    {!customConfiguration&&product.description&&<div className="public-product-description">
     <h2>{descriptionTitle}</h2>
     <p>{product.description}</p>
     {editorialDescription && <p>{editorialDescription}</p>}
     {local?.descriptionNote && <p>{local.descriptionNote}</p>}
    </div>}
    {!!compatibleProducts?.length && <section className="public-product-documents" aria-labelledby="lumen-compatible-products">
     <h2 id="lumen-compatible-products">Совместимые позиции</h2>
     <ul>{compatibleProducts.map(item => <li key={item.id}>
      <Link href={publicProductHref({source:"lumen-center",sourceId:item.id})}>{item.model}</Link>
     </li>)}</ul>
    </section>}
   </article>
  </section>
  {collection && <CatalogProductShelf id="product-collection" title={`Другие модели коллекции ${collection.name}`}
   products={collection.products.slice(0,collectionShelfSize).map(shelfProduct)} moreHref={collectionHref}/>}
  <RecentlyViewedProducts current={current}/>
  {brandProfile && <section className="public-product-factory-about" aria-labelledby="product-factory-about-title">
   <h2 id="product-factory-about-title">{`О фабрике ${product.brand}`}</h2>
   <p>{saloni ? brandProfile.intro : brandProfile.aboutText}</p>
   <Link href={`${publicBrandHref(product.brand)}?tab=about#brand-catalog`}>Подробнее о фабрике <span aria-hidden="true">→</span></Link>
  </section>}
 </main>;
}
