import { noIndex, publicPageMetadata, shortDescription } from "@/lib/public-seo";
import ProductFavorite from "@/app/catalog/product-favorite";
import { lightingCredits } from "@/lib/lighting-designers";
import { lightingBlock } from "@/lib/lighting-brands";
import { isLightingBrand } from "@/lib/lighting-source";
import {catalogDetailPrice,catalogDetailFinishes,loadPublicProductDetail} from "@/lib/public-product-detail";
import {catalogFactoryBaseSelection} from "@/lib/public-product-variants";
import CeramicProduct from "../../../ceramic-product";
import SiteNavigation from "@/app/site-navigation";
import type {Metadata} from "next";
import Link from "next/link";
import {notFound,permanentRedirect} from "next/navigation";
import {catalogHasModel3D} from "@/lib/catalog-model3d";
import {fugaProductGallery} from "@/lib/fuga-product-galleries";
import {fugaCatalogGroup} from "@/lib/fuga-catalog-groups";
import {editorialProductCollectionReturn} from "@/lib/editorial-catalog-collections";
import {caliaItaliaPreviewEnabled} from "@/lib/calia-italia";
import { cattelanPreview, cattelanSlug } from "@/lib/cattelan-italia";
import {wendelboPreview} from "@/lib/wendelbo";
import {saloniPreview,saloniPublished,saloniSlug} from "@/lib/saloni-brand";
import type {FurnitureCatalogProduct} from "@/lib/furniture-catalog";
import {lumenProduct} from "@/lib/lumen-center-source";
import {publicBrandProfile} from "@/lib/public-brand-profiles";
import {cattelanProductDesigners,publicCatalogDesigner,publicDesignerProfile} from "@/lib/public-designers";
import {publicBrandHref,publicBrandSlug,publicProductHref,publicProductType,safeCatalogReturn} from "@/lib/public-catalog";
import {publicCollectionProducts} from "@/lib/public-product-collection";
import CatalogProductActions from "../../../catalog-product-actions";
import CatalogProductOptions from "../../../catalog-product-options";
import ProductPhotoSlider from "../../../product-photo-slider";
import ProductFactoryPhotos from "../../../product-factory-photos";
import ProductModelRequest from "../../../product-model-request";
import CatalogProductShelf, {type ShelfProduct} from "../../../catalog-product-shelf";
import RecentlyViewedProducts from "../../../recently-viewed-products";
import CollectionBackLink from "../../../collections/collection-back-link";

type PageProps={params:Promise<{source:string;id:string}>;searchParams:Promise<{from?:string|string[];variant?:string|string[];finishes?:string|string[];fabric?:string|string[];inMyRoom?:string}>};
const collectionShelfSize = 12;

function shelfProduct(product: FurnitureCatalogProduct): ShelfProduct {
 return {href:publicProductHref(product),name:product.name,image:product.image,brand:product.brand,article:product.article};
}

export async function generateMetadata({params}: PageProps): Promise<Metadata> {
 const {source,id} = await params;
 const product = await loadPublicProductDetail(source,id);
 if (!product) return {};
 const card = product.ceramic ?? product.card;
 const article = card.article?.trim();
 const name = card.name.trim();
 const identity = [card.brand, article && "арт. " + article].filter(Boolean).join(", ");
 const details = shortDescription((product.ceramic ? card.description : product.description || card.description) ?? "");
 const summary = details && details !== name ? details : "Фотографии и характеристики в каталоге Room Design.";
 return publicPageMetadata({
  path: publicProductHref(card),
  title: name + (article ? " — " + article : " · " + card.brand) + " | Room Design",
  description: shortDescription(name + " (" + identity + "). " + summary),
  image: card.image,
  imageAlt: name,
  robots: (product.ceramic && process.env.NODE_ENV !== "production")
   || (source === cattelanSlug && cattelanPreview())
   || (source === "wendelbo" && wendelboPreview())
   || (source === "giovannetti" && process.env.NODE_ENV === "development")
   || (source === "calia-italia" && caliaItaliaPreviewEnabled())
   || (source === saloniSlug && saloniPreview() && !saloniPublished()) ? noIndex : undefined,
 });
}

export default async function ProductPage({params,searchParams}:PageProps){
 const[{source,id},query]=await Promise.all([params,searchParams]);
 if((source==="giovannetti" || source==="naturedesign" || source==="calia-italia" || source===saloniSlug || source===cattelanSlug) && (query.finishes!==undefined || Array.isArray(query.variant)))notFound();
 if(source===saloniSlug && Array.isArray(query.fabric))notFound();
 if((isLightingBrand(source) || source==="lumen-center" || source==="laudarte" || source==="united-alabaster") && Array.isArray(query.variant))notFound();
 const product=await loadPublicProductDetail(source,id,typeof query.variant==="string"?query.variant:undefined,
  typeof query.fabric==="string"?query.fabric:undefined);
 if(!product)notFound();
 if(product.ceramic) return <CeramicProduct product={product.ceramic} from={typeof query.from==="string"?query.from:undefined} />;
 const {variant,naturedesign,caliaItalia,laudarte,unitedAlabaster,local,selection,card,alias,customFinish}=product;
 const giovannetti = "giovannetti" in product ? product.giovannetti : undefined;
 const wendelbo = "wendelbo" in product ? product.wendelbo : undefined;
 const cattelan = "cattelan" in product ? product.cattelan : undefined;
 const matrixProduct=naturedesign??caliaItalia??giovannetti??wendelbo??cattelan;
 const saloni = "saloni" in product ? product.saloni : undefined;
 const saloniFabric = !!saloni?.variant?.finish;
 const saloniFinishQuery = saloni?.selectedFabric ? new URLSearchParams({fabric:saloni.selectedFabric}).toString() : undefined;
 const configurable=laudarte??unitedAlabaster;
 const finishes=catalogDetailFinishes(product,typeof query.finishes==="string"?query.finishes:"");
 const requestedReturn=typeof query.from==="string"?query.from:undefined;
 const collectionReturn=editorialProductCollectionReturn(requestedReturn,card.id);
 const type=publicProductType(product),from=collectionReturn??safeCatalogReturn(requestedReturn,product.brand);
 if(alias){
  const target=product.variants.current.href;
  permanentRedirect(typeof query.from==="string"?`${target}${target.includes("?")?"&":"?"}from=${encodeURIComponent(from)}`:target);
 }
 const grouped=fugaCatalogGroup(card);
 const customConfiguration=customFinish || Boolean(variant&&!grouped);
 const selectedCatalogVariant=matrixProduct?.variant?.id??saloni?.variant?.id??selection?.sku??variant?.id??(grouped?catalogFactoryBaseSelection(product):undefined);
 const upholstered=["sofa","bed","ottoman","armchair","chair","bench","bar-stool"].some(kind=>kind===type?.type)
  || /^(?:Кресло|Стул|Пуф|Банкетка)\s/i.test(product.name);
 const hasModel = catalogHasModel3D(product);
 const modelStatus = hasModel ? "Есть у поставщика" : "Не указано поставщиком";
 const {retailQuote,configuredPrice} = await catalogDetailPrice(product,Boolean(finishes?.query), {
  variant: typeof query.variant === "string" ? query.variant : undefined,
  fabric: typeof query.fabric === "string" ? query.fabric : undefined,
 });
 const quote = matrixProduct ?? saloni ?? retailQuote;
 const articleLabel = source==="vibia" ? "Базовый код" : customFinish || (unitedAlabaster && finishes?.query) ? "Артикул базовой модели" : "Артикул";
 const price = configuredPrice > 0 ? `${configuredPrice.toLocaleString("ru-RU")} ₽${product.priceUnit === "модуль" ? " за модуль" : ""}` : isLightingBrand(source) ? "По запросу" : "Цена по запросу";
 const photos = [...new Set([finishes?.image, selection?.image, product.image, ...product.images].filter((image):image is string=>Boolean(image)))];
 const manufacturer = fugaProductGallery(product);
 const manufacturerPhotos = (matrixProduct?.item.photos ?? selection?.photos ?? local?.photos ?? manufacturer?.images ?? []).filter(image => !photos.includes(image));
 const brandProfile = publicBrandProfile(publicBrandSlug(product.brand));
 const designer = publicCatalogDesigner(card);
 const cattelanDesigners = cattelan ? cattelanProductDesigners(card.sourceId) : [];
 const lightingSize = isLightingBrand(source) ? selection?.specs.find(spec => spec.name === "Размеры")?.value : undefined;
 const caliaDesigners = caliaItalia?.item.designers.flatMap(({slug,role})=>{
  const profile=publicDesignerProfile("calia-italia",slug);
  return profile?[{...profile,creditRole:role}]:[];
 }) ?? [];
 const documents = local?.documents;
 const documentRows = [
  { name: "Производитель", label: cattelan?.item.official.endsWith("/products") ? "Каталог Cattelan Italia" : "Модель на сайте Cattelan Italia", href: cattelan?.item.official },
  { name: "Размеры", label: "Схема производителя", href: cattelan?.item.technical || undefined },
  { name: "Производитель", label: "Модель на сайте Giovannetti", href: giovannetti?.item.url },
  { name: "Производитель", label: "Страница на сайте фабрики", href: isLightingBrand(source) ? selection?.official ?? local?.official : undefined },
  { name: "Размеры и комплектации", label: "Технический каталог Saloni (PDF)", href: saloni?.item.technical },
  { name: "Спецификация", label: "Спецификация Saloni (PDF)", href: saloni?.item.specification },
  { name: "Файлы 3D", label: "Архив 3D-моделей Saloni", href: saloni?.item.model },
  { name: "Производитель", label: "Модель в каталоге Saloni", href: saloni?.item.url },
  { name: "Исполнение", label: "Карточка Flos", href: source==="flos" ? selection?.datasheet : undefined },
  { name: "Инструкции", label: "Инструкция по монтажу", href: documents?.manual, prominent: true },
  { name: "Паспорт", label: unitedAlabaster && documents?.datasheet ? "Технический PDF семейства Moon" : "Технический паспорт производителя", href: source==="flos" ? selection?.technicalDrawing : selection?.datasheet ?? documents?.datasheet },
  ...((caliaItalia?.item.technical ?? []).map((href,index) => ({
   name:index===0?"Паспорт":"Дополнительный паспорт",label:index===0?"Технический паспорт производителя (PDF)":"Дополнительные схемы производителя (PDF)",href,prominent:false,
  }))),
  ...((local?.drawings ?? []).map((href, index, drawings) => ({
   prominent: false, name: "Размеры", label: drawings.length === 1 ? "Габаритный чертёж" : 'Габаритный чертёж №' + (index + 1), href,
  }))),
  { name: "Чертежи", label: "Технические чертежи из каталога Naturedesign (PDF)", href: naturedesign?.item.technical },
  { name: "Чертёж", label: "Схема производителя", href: source === "and-costa" || source === "a-n-d" ? selection?.technicalDrawing : unitedAlabaster?.technicalDrawing },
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
 const descriptionTitle = local && !("catalogType" in local)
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
  ...(matrixProduct?.variant?.specs.filter(({name})=>(!caliaItalia || name!=="Код комплектации")
    && (!cattelanDesigners.length || name!=="Дизайнер")).map(({name,value})=>[name,value])??[]),
  ...(selection?.specs.map(({name,value})=>[name,value])??[]),
  ...(saloni ? product.parameters.map(({name,value})=>[name,value]) : []),
 ].filter(([,value]) => Boolean(value));
 const jsonLd={"@context":"https://schema.org","@type":"Product",name:product.name,image:photos,sku:isLightingBrand(source)?(source==="vibia"?undefined:product.article||undefined):product.article||(laudarte||matrixProduct||saloni?undefined:product.sourceId),brand:{"@type":"Brand",name:product.brand},description:!variant&&product.description||undefined,offers:!saloni&&!unitedAlabaster&&!matrixProduct&&!variant&&configuredPrice>0?{"@type":"Offer",priceCurrency:"RUB",price:configuredPrice,availability:product.available?"https://schema.org/InStock":"https://schema.org/PreOrder",url:`https://roomdesign.com.ru${publicProductHref(product)}`}:undefined};
 return <main className="public-catalog-shell"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd).replaceAll("<","\\u003c")}}/>
  <SiteNavigation />
  <nav className="public-product-breadcrumb" aria-label="Возврат в каталог">
    {collectionReturn ? <CollectionBackLink href={collectionReturn}/> : <Link href={product.brand==="MEGA" ? "/" : from}><span aria-hidden="true">← </span>{`Вернуться в каталог ${product.brand}`}</Link>}
  </nav>
  <section className="public-product-detail">
   <div className="public-product-media">
    <ProductFavorite detail product={{...current, image: photos[0] || current.image, article: product.article}} />
    {photos.length
     ? <ProductPhotoSlider key={photos[0]} name={product.name} photos={photos}/>
     : <div className="public-product-slider"><div className="public-product-primary public-product-no-photo">Фото появится позже</div></div>}
    {manufacturerPhotos.length > 0 && <section id="factory-photos" className="public-product-photos">
     <h2>{`Фотографии от ${product.brand}`}</h2>
     <p>{matrixProduct ? "На фотографиях фабрики отделка и состав композиции могут отличаться от выбранной комплектации." : "На фотографиях фабрики отделка может отличаться от выбранного артикула."} {manufacturer&&<a href={manufacturer.source} target="_blank" rel="noreferrer">Модель на сайте FUGA ↗</a>}</p>
     <ProductFactoryPhotos key={isLightingBrand(source) ? selection?.sku : product.id} name={product.name} photos={manufacturerPhotos} manufacturer={product.brand}/>
    </section>}
   </div>
   <article>
    <small><a className="public-product-brand-link" href={product.brand==="MEGA" ? "/catalog/configurator/saloni" : publicBrandHref(product.brand)}>{product.brand}</a></small>
    <h1>{product.name}</h1>
    {product.article && <p>{articleLabel}: <b>{product.article}</b></p>}
    <strong style={isLightingBrand(source) && !configuredPrice ? {color:"#426d50"} : undefined}>{price}</strong>
    {matrixProduct && <span className="order">{configuredPrice ? "Наличие уточняется" : "Комплектация уточняется по заявке"}{quote?.stale && quote.effectiveDate && ` · Курс ЦБ от ${quote.effectiveDate.split("-").reverse().join(".")}`}</span>}
    {!isLightingBrand(source) && !unitedAlabaster && !matrixProduct && !saloni && <span className={!customConfiguration&&product.available?"available":"order"}>{customConfiguration?"Доступность уточняется":product.available?"В наличии":"Под заказ"}{quote?.stale && quote.effectiveDate && ` · Курс ЦБ от ${quote.effectiveDate.split("-").reverse().join(".")}`}</span>}
    {saloni && quote?.stale && quote.effectiveDate && <span className="order">{`Курс ЦБ от ${quote.effectiveDate.split("-").reverse().join(".")}`}</span>}
    {product.priceNotice && configuredPrice > 0 && <p className="public-product-variant-note">{product.priceNotice}.</p>}
    {cattelan && <p className="public-product-variant-note">На фото показано одно из исполнений модели. Цена и параметры относятся к выбранному варианту.</p>}
    {cattelan?.variant.unit === "module" && <p className="public-product-variant-note">Цена указана за отдельный модуль.</p>}
    {wendelbo && <p className="public-product-variant-note">Фото показывает одно из исполнений коллекции. Размеры и цена относятся к выбранному артикулу.</p>}
    {wendelbo?.variant?.option.part === "module" && <p className="public-product-variant-note">Указана цена отдельного модуля. Стоимость всей композиции рассчитывается по составу.</p>}
    {wendelbo?.variant?.option.part === "accessory" && <p className="public-product-variant-note">Выбрана отдельная принадлежность из коллекции.</p>}
    {(wendelbo === undefined || wendelbo.variant) && <CatalogProductOptions splitArticles={!!selection?.legacyId} lightingSize={lightingSize} fabric={saloniFabric && saloni ? {selected:saloni.selectedFabric,options:saloni.fabricOptions} : undefined}
     finishLabel={source==="vibia" ? "Комплектация" : isLightingBrand(source) ? "Исполнение" : saloniFabric ? "Категория ткани" : (giovannetti || wendelbo) && upholstered ? "Категория обивки" : undefined} hideFinish={!!saloni && !saloniFabric}
     variants={product.variants} from={from} upholstered={upholstered} lighting={!!local} namedConfigurations={!!(configurable||matrixProduct)} dimensionLabel={saloni?.variant || giovannetti || wendelbo || cattelan ? "Комплектация" : naturedesign?.item.dimensionLabel} configurationOnly={Object.hasOwn(lightingBlock,source) || source==="vibia" || naturedesign?.item.id==="stem"} finishGroups={configurable?.finishGroups} finishes={finishes?.query}/>}
    {!!wendelbo?.fabrics.length && <details className="public-product-sku-options">
      <summary>Обивки выбранной группы</summary>
      <ul>{wendelbo.fabrics.map(fabric => <li key={fabric.name + fabric.maker}>{fabric.name} · {fabric.maker}{fabric.limited ? " · до исчерпания остатков" : ""}</li>)}</ul>
    </details>}
    {saloni?.variant && <p className="public-product-variant-note">Отделка и состав на фото могут отличаться от выбранной комплектации.</p>}
    {giovannetti && <p className="public-product-variant-note">Фото фабрики показывают модель в одном из исполнений. Цена указана для выбранной комплектации.</p>}
    {naturedesign && <p className="public-product-variant-note">Фото показывают модель в одной из отделок.{naturedesign.item.note && ` ${naturedesign.item.note}`}</p>}
    {caliaItalia && <p className="public-product-variant-note">Фото показывают модель в одной из комплектаций. Размеры и цена указаны для выбранной версии и категории обивки.</p>}
    {customConfiguration && <p className="public-product-variant-note">Фото и примерка показывают базовую комплектацию.</p>}
    {source==="vibia" && <p className="public-product-variant-note">Для заказа нужно уточнить полный артикул и отделку.</p>}
    {local?.diagram && <p className="public-product-variant-note">На изображении — чертёж фабрики.</p>}
    {unitedAlabaster && finishes?.query && <p className="public-product-variant-note">Цена выбранной отделки уточняется по заявке.</p>}
    {local && !local.diagram && <p className="public-product-variant-note">{unitedAlabaster?.photoNote ?? "Фото модели. Отделка и комплектация на снимке могут отличаться от выбранных."}</p>}
    <CatalogProductActions key={product.variants.current.href+(finishes?.query??saloniFinishQuery??"")} room={query.inMyRoom}
     product={{name:product.name,brand:product.brand,article:product.article,articleLabel,dimensions:saloni || wendelbo ? [product.widthMm,product.depthMm,product.heightMm].filter(Boolean).join(" × ") : lightingSize ?? product.variants.current.dimensions,
      finish:[product.variants.current.finish,saloni?.selectedFabric,saloni?.variant?.entry.label,finishes?.label].filter(Boolean).join(" · "),construction:"",price}}
     catalog={{source:product.source,id:product.sourceId,variant:selectedCatalogVariant,finishes:finishes?.query??saloniFinishQuery,image:photos[0]??product.image}}/>
    <dl>
     <div><dt>3D-модель</dt><dd className="public-model-request-cell">
      <span className={hasModel?"public-model-available":undefined}>{modelStatus}</span>
      <ProductModelRequest key={product.variants.current.href+(finishes?.query??saloniFinishQuery??"")} product={{name:product.name,article:customConfiguration?(variant?.code||product.article):product.article,source:product.source,id:product.sourceId,variant:selectedCatalogVariant,finishes:finishes?.query??saloniFinishQuery}}/>
     </dd></div>
     {detailRows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
     {lightingCredits(card.id).map(credit => <div key={credit.href}><dt>{credit.role}</dt><dd><Link className="public-product-spec-link" href={credit.href}>{credit.name}</Link></dd></div>)}
     {designer && <div><dt>Дизайнер</dt><dd><Link className="public-product-spec-link" href={designer.href}>{designer.name}</Link></dd></div>}
     {cattelanDesigners.map(person => <div key={person.href}><dt>{cattelanDesigners.length > 1 ? "Соавтор" : "Дизайнер"}</dt><dd><Link className="public-product-spec-link" href={person.href}>{person.name}</Link></dd></div>)}
     {caliaDesigners.map(person=><div key={person.href}><dt>{person.creditRole}</dt><dd><Link className="public-product-spec-link" href={person.href}>{person.name}</Link></dd></div>)}
     {!designer && naturedesign?.item.credit && <div><dt>Дизайнер</dt><dd>{naturedesign.item.credit}</dd></div>}
     {documentRows.map(({name,label,href,prominent})=>href && <div key={name+href}>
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
    {!product.description && local?.descriptionNote && <p>{local.descriptionNote}</p>}
    {!customConfiguration&&product.description&&<div id="product-description" className="public-product-description">
     <h2>{descriptionTitle}</h2>
     <p>{product.description}</p>
     {editorialDescription && <p>{editorialDescription}</p>}
     {wendelbo?.item.editorialDescription && <p className="public-product-description-paragraph">{wendelbo.item.editorialDescription}</p>}
     {wendelbo && <p><a className="public-product-spec-link" href={wendelbo.variant?.option.dimensionsSource ?? wendelbo.item.official} target="_blank" rel="noreferrer">Модель на сайте Wendelbo ↗</a></p>}
     {giovannetti?.item.editorialDescription.map(paragraph =>
      <p className="public-product-description-paragraph" key={paragraph}>{paragraph}</p>
     )}
     {!!giovannetti?.item.descriptionSources?.length && <ul className="public-product-description-sources">
      {giovannetti.item.descriptionSources.map(({ label, href }) => <li key={href}>
       <a className="public-product-spec-link" href={href} target="_blank" rel="noreferrer">{label} <span aria-hidden="true">↗</span></a>
      </li>)}
     </ul>}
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
