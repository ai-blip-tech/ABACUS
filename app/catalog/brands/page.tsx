import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {publicBrandHref,publicBrandSlug} from "@/lib/public-catalog";

export const metadata:Metadata={title:"Все производители мебели | Room Design",description:"Бренды и производители мебели в каталоге Room Design.",alternates:{canonical:"https://roomdesign.com.ru/catalog/brands"}};

const logos:Record<string,string>={"fuga":"/catalog-brands/fuga.png","leve-home":"/catalog-brands/leve-home.png","norr-mobler":"/catalog-brands/norr-mobler.png","norr-carpets":"/catalog-brands/norr-carpets.png","seyvaa-paris":"/catalog-brands/seyvaa.svg","mobliberica":"/catalog-brands/mobliberica.webp"};

export default async function BrandsPage(){
 await connection();
 const{products}=await loadFurnitureCatalog();
 const brands=[...products.reduce((map,product)=>{const slug=publicBrandSlug(product.brand),entry=map.get(slug)||{slug,name:product.brand,count:0};entry.count++;map.set(slug,entry);return map;},new Map<string,{slug:string;name:string;count:number}>()).values()].sort((a,b)=>a.name.localeCompare(b.name,"ru"));
 return <main className="public-catalog-shell">
  <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands" aria-current="page">Все производители</Link></nav></header>
  <section className="public-brands-hero"><p>КАТАЛОГ ROOM DESIGN</p><h1>Все производители</h1><span>Выберите бренд, чтобы посмотреть весь опубликованный ассортимент — без ограничения одним типом мебели.</span></section>
  <section className="public-brand-grid" aria-label="Производители">{brands.map(brand=><Link href={publicBrandHref(brand.name)} key={brand.slug}><span>{logos[brand.slug]?<img src={logos[brand.slug]} alt=""/>:<b>{brand.name.slice(0,2)}</b>}</span><h2>{brand.name}</h2><p>{brand.count.toLocaleString("ru-RU")} товаров</p><i>Открыть бренд →</i></Link>)}</section>
 </main>;
}
