import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {matchesCatalogType} from "@/lib/catalog-filter";
import {publicBrandHref,publicBrandProducts,publicBrandTypes,publicProductHref} from "@/lib/public-catalog";
import {publicBrandProfile} from "@/lib/public-brand-profiles";
import CatalogScrollMemory from "../../catalog-scroll-memory";

const PAGE_SIZE=24;
type PageProps={params:Promise<{brand:string}>;searchParams:Promise<{type?:string|string[];page?:string|string[]}>};

async function brandData(slug:string){const{products}=await loadFurnitureCatalog();const items=publicBrandProducts(products,decodeURIComponent(slug));return{items,name:items[0]?.brand||""};}
export async function generateMetadata({params}:PageProps):Promise<Metadata>{const{brand}=await params,{name}=await brandData(brand);if(!name)return{};return{title:`${name}: мебель и товары | Room Design`,description:`Весь опубликованный ассортимент ${name} в каталоге Room Design.`,alternates:{canonical:`https://roomdesign.com.ru${publicBrandHref(name)}`}};}

export default async function BrandPage({params,searchParams}:PageProps){
 const[{brand},query]=await Promise.all([params,searchParams]),{items,name}=await brandData(brand);if(!items.length)notFound();
 const profile=publicBrandProfile(decodeURIComponent(brand));
 const types=publicBrandTypes(items),requested=typeof query.type==="string"?query.type:"",active=types.some(type=>type.type===requested)?requested:"all";
 const filtered=active==="all"?items:items.filter(product=>matchesCatalogType(product,active,product._trail||""));
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),rawPage=typeof query.page==="string"?Number(query.page):1,page=Math.min(pages,Math.max(1,Number.isFinite(rawPage)?Math.floor(rawPage):1)),visible=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
 const base=publicBrandHref(name),listUrl=active==="all"?(page===1?base:`${base}?page=${page}`):`${base}?type=${encodeURIComponent(active)}${page>1?`&page=${page}`:""}`;
 const pageHref=(target:number)=>active==="all"?(target===1?base:`${base}?page=${target}`):`${base}?type=${encodeURIComponent(active)}${target>1?`&page=${target}`:""}`;
 return <main className="public-catalog-shell"><CatalogScrollMemory/>
  <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link></nav></header>
  {profile?<>
   <section className="public-brand-story">
    <div className="public-brand-story-copy"><p><Link href="/catalog/brands">Все производители</Link> / {name}</p><img src={profile.logo} alt={`Логотип ${name}`}/><span>{profile.eyebrow}</span><h1>{profile.lead}</h1><p>{profile.story}</p><a href={profile.officialUrl} target="_blank" rel="noreferrer">Официальный сайт FUGA ↗</a></div>
    <div className="public-brand-story-images" aria-label="FUGA — о фабрике">{profile.images.map((image,index)=><img key={image} src={image} alt={`FUGA — производство и дизайн ${index+1}`}/>)}</div>
   </section>
   <section className="public-brand-facts">{profile.highlights.map(item=><div key={item.label}><strong>{item.value}</strong><span>{item.label}</span></div>)}</section>
   <section className="public-brand-design"><div><p>О бренде</p><h2>{profile.designTitle}</h2></div><p>{profile.designText} <a href={profile.officialAboutUrl} target="_blank" rel="noreferrer">Подробнее о фабрике ↗</a></p></section>
   <section className="public-brand-catalog-head"><div><p>Каталог бренда</p><h2>Все товары {name}</h2></div><p>{items.length.toLocaleString("ru-RU")} опубликованных товаров. Фото и характеристики поступают из действующего каталога партнёра; каждый артикул показан отдельно.</p></section>
  </>:<section className="public-brand-head"><div><p><Link href="/catalog/brands">Все производители</Link> / {name}</p><h1>{name}</h1><span>{items.length.toLocaleString("ru-RU")} опубликованных товаров</span></div><p>Фото и данные поступают из действующего каталога партнёра. Каждый артикул показан отдельно.</p></section>}
  <nav className="public-type-filter" aria-label="Тип товара"><Link className={active==="all"?"active":""} href={base}>Все <span>{items.length}</span></Link>{types.map(type=><Link className={active===type.type?"active":""} href={`${base}?type=${type.type}`} key={type.type}>{type.name} <span>{type.count}</span></Link>)}{active!=="all"&&<Link className="reset" href={base}>Сбросить фильтр ×</Link>}</nav>
  <div className="public-result-line"><b>{active==="all"?"Все товары":types.find(type=>type.type===active)?.name}</b><span>{filtered.length.toLocaleString("ru-RU")} товаров</span></div>
  <section className="public-product-grid" aria-label={`Товары ${name}`}>{visible.map(product=>{const productUrl=`${publicProductHref(product)}?from=${encodeURIComponent(listUrl)}`;return <article id={`product-${encodeURIComponent(product.id)}`} key={product.id}><Link className="public-product-image" href={productUrl}><img src={product.image} alt={product.name}/><span>{product.available?"В наличии":"Под заказ"}</span></Link><small>{product.brand}</small><h2><Link href={productUrl}>{product.name}</Link></h2><p>{product.article&&`Арт. ${product.article}`}</p>{[product.widthMm,product.depthMm,product.heightMm].some(Boolean)&&<p>{product.widthMm||"—"} × {product.depthMm||"—"} × {product.heightMm||"—"} мм</p>}<strong>{product.price>0?`${product.price.toLocaleString("ru-RU")} ₽`:"Цена по запросу"}</strong><Link className="public-view-product" href={productUrl}>Посмотреть товар</Link></article>;})}</section>
  {pages>1&&<nav className="public-pagination" aria-label="Страницы каталога">{page>1&&<Link href={pageHref(page-1)}>← Назад</Link>}{Array.from({length:pages},(_,index)=>index+1).filter(value=>value===1||value===pages||Math.abs(value-page)<=2).map((value,index,array)=><span key={value}>{index>0&&value-array[index-1]>1&&<i>…</i>}<Link aria-current={value===page?"page":undefined} href={pageHref(value)}>{value}</Link></span>)}{page<pages&&<Link href={pageHref(page+1)}>Далее →</Link>}</nav>}
 </main>;
}
