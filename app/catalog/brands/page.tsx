import { SiteAccountControl } from "@/app/site-account";
import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {loadFurnitureCatalog} from "@/lib/furniture-catalog";
import {publicBrandHref} from "@/lib/public-catalog";
import {publicBrandDirectory,publicBrandLogo} from "@/lib/public-brand-profiles";

export const metadata:Metadata={title:"Все производители мебели | Room Design",description:"Бренды и производители мебели в каталоге Room Design.",alternates:{canonical:"https://roomdesign.com.ru/catalog/brands"}};

export default async function BrandsPage(){
 await connection();
 const{products}=await loadFurnitureCatalog();
 const brands=[...publicBrandDirectory(products)].sort(([,a],[,b])=>a.localeCompare(b,"ru"));
 return <main className="public-catalog-shell">
  <header className="public-catalog-nav"><Link href="/" className="room-design-wordmark">ROOM DESIGN</Link><nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands" aria-current="page">Все производители</Link><SiteAccountControl /></nav></header>
  <section className="public-brands-hero"><p>КАТАЛОГ ROOM DESIGN</p><h1>Все производители</h1><span>Выберите бренд, чтобы посмотреть весь опубликованный ассортимент — без ограничения одним типом мебели.</span></section>
  <section className="public-brand-grid" aria-label="Производители">{brands.map(([slug,name])=>{const logo=publicBrandLogo(slug);return <Link href={publicBrandHref(name)} key={slug}><span>{logo?<img src={logo} alt=""/>:<b>{name.slice(0,2)}</b>}</span><h2>{name}</h2></Link>;})}</section>
 </main>;
}
