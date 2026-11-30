import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { lumenCatalogEnabled, lumenProductTypes } from "@/lib/lumen-center-catalog";
import { lumenDesignerProfile } from "@/lib/lumen-center-designers";
import { lumenProductsByDesigner } from "@/lib/lumen-center-source";
import "./designer-page.css";

type DesignerPageProps = { params: Promise<{ designer: string }> };

const showroom = "/catalog/brands/lumen-center";

export async function generateMetadata({ params }: DesignerPageProps): Promise<Metadata> {
  const { designer } = await params;
  const profile = lumenCatalogEnabled() && lumenDesignerProfile(designer);
  return profile ? {
    title: `${profile.name} · Lumen Center | Room Design`,
    description: profile.bio,
    alternates: { canonical: `https://roomdesign.com.ru${profile.href}` },
  } : {};
}

export default async function DesignerPage({ params }: DesignerPageProps) {
  const { designer } = await params;
  const profile = lumenCatalogEnabled() && lumenDesignerProfile(designer);
  if (!profile) notFound();
  const products = lumenProductsByDesigner(designer);

  return (
    <main className="public-catalog-shell">
      <header className="public-catalog-nav">
        <Link href="/" className="room-design-wordmark">ROOM DESIGN</Link>
        <nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link></nav>
      </header>
      <nav className="public-product-breadcrumb lumen-designer-backlinks" aria-label="Навигация профиля">
        <Link href="/designers"><span aria-hidden="true">← </span>Все дизайнеры</Link>
        <Link href={showroom}>Каталог Lumen Center</Link>
      </nav>
      <section className="lumen-designer-profile" aria-labelledby="lumen-designer-name">
        <figure>
          <img src={profile.image.src} alt={profile.image.alt} fetchPriority="high" />
          {profile.image.caption && <figcaption>{profile.image.caption}</figcaption>}
        </figure>
        <div>
          <p className="lumen-designer-role">{profile.role}</p>
          <h1 id="lumen-designer-name">{profile.name}</h1>
          {profile.originalName && <p className="lumen-designer-original">{profile.originalName}</p>}
          <p className="lumen-designer-bio">{profile.bio}</p>
          <div className="lumen-designer-sources">
            <a href={profile.source} target="_blank" rel="noreferrer">Профиль и материалы Lumen Center <span aria-hidden="true">↗</span></a>
            {profile.more && <a href={profile.more.href} target="_blank" rel="noreferrer">{profile.more.label} <span aria-hidden="true">↗</span></a>}
          </div>
        </div>
      </section>
      <section aria-labelledby="lumen-designer-works">
        <h2 className="lumen-designer-works" id="lumen-designer-works">{designer === "lumen-center" ? "Товары Lumen Center" : "Работы в каталоге Room Design"}</h2>
        <div className="public-product-grid">
          {products.map(product => {
            const name = `${lumenProductTypes[product.type].name} ${product.model}`;
            const href = `/catalog/products/lumen-center/${product.id}`;
            return (
              <article key={product.id}>
                <Link href={href} className="public-product-image" prefetch={false} aria-label={name}>
                  <img src={product.image} alt="" loading="lazy" />
                </Link>
                <h3 className="lumen-designer-product"><Link href={href} prefetch={false}>{name}</Link></h3>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
