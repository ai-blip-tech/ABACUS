import SiteNavigation from "@/app/site-navigation";
import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {loadPublicFurnitureSnapshot} from "@/lib/public-furniture-catalog-snapshot";
import {publicBrandHref} from "@/lib/public-catalog";
import {publicBrandDirectory,publicBrandLogo} from "@/lib/public-brand-profiles";
import "./brands-directory.css";

export const metadata:Metadata={title:"Все производители мебели | Room Design",description:"Бренды и производители мебели в каталоге Room Design.",alternates:{canonical:"https://roomdesign.com.ru/catalog/brands"}};

export default async function BrandsPage(){
 await connection();
 const{products}=await loadPublicFurnitureSnapshot();
 const brands=[...publicBrandDirectory(products)].sort(([,a],[,b])=>a.localeCompare(b,"ru"));
 return <main className="public-catalog-shell brands-directory">
  <SiteNavigation section="brands" />
  <section className="public-brands-hero"><p>КАТАЛОГ ROOM DESIGN</p><h1>Все производители</h1><span>Выберите бренд, чтобы посмотреть весь опубликованный ассортимент — без ограничения одним типом мебели.</span></section>
  <section className="brands-directory-grid" aria-label="Производители">
   {brands.map(([slug,name]) => {
    const logo = publicBrandLogo(slug);
    return (
     <Link href={publicBrandHref(name)} key={slug} className="brands-directory-card" data-brand={slug}>
      <span className="brands-directory-logo" aria-hidden="true">
       {logo ? <img src={logo} alt="" /> : <b>{name.slice(0,2)}</b>}
      </span>
      <h2>{name}</h2>
     </Link>
    );
   })}
  </section>
 </main>;
}
