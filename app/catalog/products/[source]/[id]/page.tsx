import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {catalogHasModel3D} from "@/lib/catalog-model3d";
import {fugaProductGallery} from "@/lib/fuga-product-galleries";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {publicBrandHref,publicProductByRoute,publicProductHref,publicProductType,safeCatalogReturn} from "@/lib/public-catalog";
import CatalogProductActions from "../../../catalog-product-actions";
import ProductPhotoSlider from "../../../product-photo-slider";
import ProductFactoryPhotos from "../../../product-factory-photos";
import ProductModelRequest from "../../../product-model-request";

type PageProps={params:Promise<{source:string;id:string}>;searchParams:Promise<{from?:string|string[]}>};
async function productData(source:string,id:string){const{products}=await loadFurnitureCatalog();return publicProductByRoute(products,decodeURIComponent(source),decodeURIComponent(id));}
export async function generateMetadata({params}:PageProps):Promise<Metadata>{const{source,id}=await params,product=await productData(source,id);if(!product)return{};const canonical=`https://roomdesign.com.ru${publicProductHref(product)}`;return{title:`${product.name} ${product.article?`— ${product.article} `:""}| Room Design`,description:product.description||`${product.name} от ${product.brand} в каталоге Room Design.`,alternates:{canonical},openGraph:{title:product.name,images:[product.image],url:canonical}};}

export default async function ProductPage({params,searchParams}:PageProps){
 const[{source,id},query]=await Promise.all([params,searchParams]),product=await productData(source,id);if(!product)notFound();
 const type=publicProductType(product),from=safeCatalogReturn(typeof query.from==="string"?query.from:undefined,product.brand),dimensions=[product.widthMm,product.depthMm,product.heightMm].some(Boolean)?`${product.widthMm||"—"} × ${product.depthMm||"—"} × ${product.heightMm||"—"} мм`:"";
 const hasModel = catalogHasModel3D(product);
 const modelStatus = hasModel ? "Есть у поставщика" : "Не указана поставщиком";
 const price = product.price > 0 ? `${product.price.toLocaleString("ru-RU")} ₽` : "Цена по запросу";
 const photos = [...new Set([product.image, ...product.images].filter(Boolean))];
 const manufacturer = fugaProductGallery(product);
 const manufacturerPhotos = manufacturer?.images.filter(image => !photos.includes(image)) ?? [];
 const detailRows = [
  ["Бренд",product.brand],["Артикул",product.article],["Тип",type?.name||product.subtype],
  ["Размеры",dimensions],["Материалы",product.material],["Цвет",product.color],
 ].filter(([,value]) => Boolean(value));
 const jsonLd={"@context":"https://schema.org","@type":"Product",name:product.name,image:photos,sku:product.article||product.sourceId,brand:{"@type":"Brand",name:product.brand},description:product.description||undefined,offers:product.price>0?{"@type":"Offer",priceCurrency:"RUB",price:product.price,availability:product.available?"https://schema.org/InStock":"https://schema.org/PreOrder",url:`https://roomdesign.com.ru${publicProductHref(product)}`}:undefined};
 return <main className="public-catalog-shell"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd).replaceAll("<","\\u003c")}}/>
  <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link></nav></header>
  <nav className="public-product-breadcrumb" aria-label="Навигация"><Link href="/catalog/brands">Производители</Link><span>/</span><Link href={publicBrandHref(product.brand)}>{product.brand}</Link><span>/</span><b>{product.name}</b></nav>
  <section className="public-product-detail">
   <ProductPhotoSlider key={product.id} name={product.name} photos={photos}/>
   <article>
    <small>{product.brand}</small>
    <h1>{product.name}</h1>
    {product.article && <p>Артикул: <b>{product.article}</b></p>}
    <strong>{price}</strong>
    <span className={product.available?"available":"order"}>{product.available?"В наличии":"Под заказ"}</span>
    <CatalogProductActions key={product.id}
     product={{name:product.name,brand:product.brand,article:product.article,dimensions,
      finish:[product.material,product.color].filter(Boolean).join(" · "),construction:"",price}}
     catalog={{source:product.source,id:product.sourceId,image:product.image,studioId:product.id}}/>
    <dl>
     <div><dt>3D-модель</dt><dd className={hasModel?"public-model-available":"public-model-request-cell"}>
      <span>{modelStatus}</span>
      {!hasModel && <ProductModelRequest key={product.id} product={{name:product.name,article:product.article,source:product.source,id:product.sourceId}}/>}
     </dd></div>
     {detailRows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {product.description&&<div className="public-product-description"><h2>Описание</h2><p>{product.description}</p></div>}
    <Link className="public-back-link" href={from}>← Вернуться к списку</Link>
   </article>
  </section>
  {manufacturer && manufacturerPhotos.length > 0 && <section className="public-product-photos">
   <h2>Фотографии от FUGA</h2>
   <p>На фотографиях фабрики отделка может отличаться от выбранного артикула. <a href={manufacturer.source} target="_blank" rel="noreferrer">Модель на сайте FUGA ↗</a></p>
   <ProductFactoryPhotos key={product.id} name={product.name} photos={manufacturerPhotos}/>
  </section>}
 </main>;
}
