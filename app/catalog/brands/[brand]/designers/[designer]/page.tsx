import { noIndex, publicPageMetadata, shortDescription } from "@/lib/public-seo";
import ProductFavorite from "@/app/catalog/product-favorite";
import SiteNavigation from "@/app/site-navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicBrandHref } from "@/lib/public-catalog";
import { publicDesignerProfile, publicDesignerWorks } from "@/lib/public-designers";
import BrandGallery from "../../brand-gallery";
import "./designer-page.css";

type DesignerPageProps = { params: Promise<{ brand: string; designer: string }> };

export async function generateMetadata({ params }: DesignerPageProps): Promise<Metadata> {
  const { brand, designer } = await params;
  const profile = publicDesignerProfile(brand, designer);
  return profile ? publicPageMetadata({
    path: profile.href,
    title: profile.name + " · " + profile.brand + " | Room Design",
    description: shortDescription(profile.bio),
    image: profile.image?.src,
    imageAlt: profile.image?.alt,
    robots: profile.previewOnly ? noIndex : undefined,
  }) : {};
}

export default async function DesignerPage({ params }: DesignerPageProps) {
  const { brand, designer } = await params;
  const profile = publicDesignerProfile(brand, designer);
  if (!profile) notFound();
  const works = profile.editorialWorks ? [] : await publicDesignerWorks(profile, designer);

  return (
    <main className="public-catalog-shell">
      <SiteNavigation section="designers" />
      <nav className="public-product-breadcrumb lumen-designer-backlinks" aria-label="Навигация профиля">
        <Link href="/designers"><span aria-hidden="true">← </span>Все дизайнеры</Link>
        {profile.factories.map(factory => <Link key={factory.name} href={publicBrandHref(factory.name)}>{factory.backlinkLabel ?? `Каталог ${factory.name}`}</Link>)}
      </nav>
      <section className="lumen-designer-profile" aria-labelledby="lumen-designer-name">
        {profile.image ? <figure>
          <img src={profile.image.src} alt={profile.image.alt} fetchPriority="high"
            data-monochrome={profile.image.monochrome ? "" : undefined} />
          {profile.image.caption && <figcaption>{profile.image.caption}</figcaption>}
        </figure> : <div className="lumen-designer-placeholder" aria-hidden="true" />}
        <div>
          <p className="lumen-designer-role">{profile.role}</p>
          <h1 id="lumen-designer-name">{profile.name}</h1>
          {profile.originalName && <p className="lumen-designer-original">{profile.originalName}</p>}
          <p className="lumen-designer-bio">{profile.bio}</p>
          <div className="lumen-designer-sources">
            {profile.factories.map(factory => (
              <a key={factory.name} href={factory.source} target="_blank" rel="noreferrer">Профиль и материалы {factory.name} <span aria-hidden="true">↗</span></a>
            ))}
            {profile.more && <a href={profile.more.href} target="_blank" rel="noreferrer">{profile.more.label} <span aria-hidden="true">↗</span></a>}
          </div>
        </div>
      </section>
      {profile.editorialWorks && <section className="lumen-designer-editorial" aria-labelledby="lumen-designer-editorial-title">
        <h2 className="lumen-designer-works" id="lumen-designer-editorial-title">{profile.editorialWorks.title}</h2>
        <BrandGallery photos={profile.editorialWorks.photos} brand={profile.brand} presentation="editorial" />
      </section>}
      {works.length > 0 && <section aria-labelledby="lumen-designer-works">
        <h2 className="lumen-designer-works" id="lumen-designer-works">{designer === "lumen-center" ? "Товары Lumen Center" : "Работы в каталоге Room Design"}</h2>
        <div className="public-product-grid">
          {works.map(({ href, name, image }) => (
            <article key={href}>
              <ProductFavorite product={{href, name, image}} />
              <Link href={href} className="public-product-image" prefetch={false} aria-label={name}>
                <img src={image} alt="" loading="lazy" />
              </Link>
              <h3 className="lumen-designer-product"><Link href={href} prefetch={false}>{name}</Link></h3>
            </article>
          ))}
        </div>
      </section>}
    </main>
  );
}
