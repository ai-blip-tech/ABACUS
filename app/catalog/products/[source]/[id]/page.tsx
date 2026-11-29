import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {catalogHasModel3D} from "@/lib/catalog-model3d";
import {fugaEditorialDescription} from "@/lib/fuga-editorial-description";
import {fugaProductGallery} from "@/lib/fuga-product-galleries";
import {catalogFactoryPriceEur,fugaRetailQuote} from "@/lib/fuga-catalog-price";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {publicProductByRoute,publicProductHref,publicProductType,safeCatalogReturn} from "@/lib/public-catalog";
import {catalogFactoryBaseSelection,catalogFactoryVariant,publicProductVariants} from "@/lib/public-product-variants";
import CatalogProductActions from "../../../catalog-product-actions";
import CatalogProductOptions from "../../../catalog-product-options";
import ProductPhotoSlider from "../../../product-photo-slider";
import ProductFactoryPhotos from "../../../product-factory-photos";
import ProductModelRequest from "../../../product-model-request";

type PageProps={params:Promise<{source:string;id:string}>;searchParams:Promise<{from?:string|string[];variant?:string|string[]}>};
async function productData(source:string,id:string,variantId?:string){
 const {products}=await loadFurnitureCatalog();
 const product=publicProductByRoute(products,decodeURIComponent(source),decodeURIComponent(id));
 if(!product)return null;
 const variant=variantId?catalogFactoryVariant(product,variantId):undefined;
 if(variantId&&!variant)return null;
 return {...product,variant,description:fugaEditorialDescription(product,products),variants:publicProductVariants(product,products,undefined,variant?.id)};
}
export async function generateMetadata({params}:PageProps):Promise<Metadata>{const{source,id}=await params,product=await productData(source,id);if(!product)return{};const canonical=`https://roomdesign.com.ru${publicProductHref(product)}`;return{title:`${product.name} ${product.article?`— ${product.article} `:""}| Room Design`,description:product.description||`${product.name} от ${product.brand} в каталоге Room Design.`,alternates:{canonical},openGraph:{title:product.name,images:[product.image],url:canonical}};}

export default async function ProductPage({params,searchParams}:PageProps){
 const[{source,id},query]=await Promise.all([params,searchParams]);
 const product=await productData(source,id,typeof query.variant==="string"?query.variant:undefined);
 if(!product)notFound();
 const {variant}=product;
 const type=publicProductType(product),from=safeCatalogReturn(typeof query.from==="string"?query.from:undefined,product.brand);
 const upholstered=["sofa","bed","ottoman","armchair","chair","bench","bar-stool"].some(kind=>kind===type?.type)
  || /^(?:Кресло|Стул|Пуф|Банкетка)\s/i.test(product.name);
 const hasModel = catalogHasModel3D(product);
 const modelStatus = hasModel ? "Есть у поставщика" : "Не указано поставщиком";
 const priceEur = catalogFactoryPriceEur(variant?.id ?? catalogFactoryBaseSelection(product));
 const quote = priceEur === undefined ? null : await fugaRetailQuote(priceEur);
 const priceRub = variant || priceEur !== undefined ? quote?.rubles ?? 0 : product.price;
 const price = priceRub > 0 ? `${priceRub.toLocaleString("ru-RU")} ₽` : "Цена по запросу";
 const photos = [...new Set([product.image, ...product.images].filter(Boolean))];
 const manufacturer = fugaProductGallery(product);
 const manufacturerPhotos = manufacturer?.images.filter(image => !photos.includes(image)) ?? [];
 const detailRows = [
  ["Бренд",product.brand],["Артикул",product.article],["Тип",type?.name||product.subtype],
  ["Код фабрики",variant?.code],
  ["Материалы",variant?undefined:product.material],["Цвет",variant?undefined:product.color],
 ].filter(([,value]) => Boolean(value));
 const jsonLd={"@context":"https://schema.org","@type":"Product",name:product.name,image:photos,sku:product.article||product.sourceId,brand:{"@type":"Brand",name:product.brand},description:!variant&&product.description||undefined,offers:!variant&&priceRub>0?{"@type":"Offer",priceCurrency:"RUB",price:priceRub,availability:product.available?"https://schema.org/InStock":"https://schema.org/PreOrder",url:`https://roomdesign.com.ru${publicProductHref(product)}`}:undefined};
 return <main className="public-catalog-shell"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd).replaceAll("<","\\u003c")}}/>
  <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link></nav></header>
  <nav className="public-product-breadcrumb" aria-label="Возврат в каталог">
    <Link href={from}><span aria-hidden="true">← </span>{`Вернуться в каталог ${product.brand}`}</Link>
  </nav>
  <section className="public-product-detail">
   <ProductPhotoSlider key={product.id} name={product.name} photos={photos}/>
   <article>
    <small>{product.brand}</small>
    <h1>{product.name}</h1>
    {product.article && <p>Артикул: <b>{product.article}</b></p>}
    <strong>{price}</strong>
    <span className={!variant&&product.available?"available":"order"}>{variant?"Доступность уточняется":product.available?"В наличии":"Под заказ"}{quote?.stale && ` · Курс ЦБ от ${quote.effectiveDate.split("-").reverse().join(".")}`}</span>
    <CatalogProductOptions variants={product.variants} from={from} upholstered={upholstered}/>
    {variant && <p className="public-product-variant-note">Фото и примерка показывают базовую комплектацию.</p>}
    <CatalogProductActions key={product.variants.current.href}
     product={{name:product.name,brand:product.brand,article:product.article,dimensions:product.variants.current.dimensions,
      finish:product.variants.current.finish,construction:"",price}}
     catalog={{source:product.source,id:product.sourceId,variant:variant?.id,image:product.image,studioId:product.id}}/>
    <dl>
     <div><dt>3D-модель</dt><dd className={hasModel?"public-model-available":"public-model-request-cell"}>
      <span>{modelStatus}</span>
      {!hasModel && <ProductModelRequest key={product.id} product={{name:product.name,article:product.article,source:product.source,id:product.sourceId}}/>}
     </dd></div>
     {detailRows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {!variant&&product.description&&<div className="public-product-description"><h2>Описание</h2><p>{product.description}</p></div>}
   </article>
  </section>
  {manufacturer && manufacturerPhotos.length > 0 && <section className="public-product-photos">
   <h2>Фотографии от FUGA</h2>
   <p>На фотографиях фабрики отделка может отличаться от выбранного артикула. <a href={manufacturer.source} target="_blank" rel="noreferrer">Модель на сайте FUGA ↗</a></p>
   <ProductFactoryPhotos key={product.id} name={product.name} photos={manufacturerPhotos}/>
  </section>}
 </main>;
}
