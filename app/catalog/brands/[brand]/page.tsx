import ConfiguratorLink from "../../configurator-link";
import { publicPageMetadata, shortDescription } from "@/lib/public-seo";
import { isLightingBrand } from "@/lib/lighting-source";
import SiteNavigation from "@/app/site-navigation";
import DesignerCard from "@/app/designer-card";
import "@/app/designers/designers.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBrandCatalog, sortOptions, type BrandSearch } from "@/lib/public-brand-catalog";
import { publicBrandLogo, type PublicBrandProfile } from "@/lib/public-brand-profiles";
import { laudarteProduct } from "@/lib/laudarte-source";
import { saloniSlug } from "@/lib/saloni-brand";
import { loadSaloniProduct } from "@/lib/saloni-source";
import { isCeramicBrand } from "@/lib/ceramic-brands";
import { publicProductHref } from "@/lib/public-catalog";
import { headers } from "next/headers";
import {giovannettiConfiguratorEnabled} from "@/lib/giovannetti-configurator";
import { saloniConfiguratorEnabled } from "@/lib/saloni-configurator";
import { saloniFurnitureFactory } from "@/lib/planning-plan/furniture-configurator-factories";
import { caliaConfiguratorHref, caliaConfiguratorEnabled, isNorrConfiguratorHost } from "@/lib/calia-configurator";
import { furnitureConfiguratorFactories } from "@/lib/planning-plan/furniture-configurator-factories";
import BrandFilters from "./brand-filters";
import BrandGallery from "./brand-gallery";
import BrandProductList from "./brand-product-list";
import { cattelanBrandDesigners } from "@/lib/public-designers";
import { cattelanSlug } from "@/lib/cattelan-italia";
import "./brand-page.css";

type PageProps = {
  params: Promise<{ brand: string }>;
  searchParams: Promise<BrandSearch>;
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ brand }, search] = await Promise.all([params, searchParams]);
  const catalog = await getBrandCatalog(brand, search);
  if (!catalog) return {};
  const { name, base, listUrl, about, query, type, sort, stock, collection, profile, hero } = catalog;
  const filtered = Boolean(query || type || sort || stock || collection);
  const path = about || filtered ? base : listUrl;
  const page = new URLSearchParams(path.split("?")[1]).get("page");
  const brandTitle = profile?.metadata?.title ?? name + " — каталог фабрики | Room Design";
  const description = shortDescription(profile?.metadata?.description ?? profile?.intro ??
    "Ассортимент " + name + " в Room Design. Смотрите модели, характеристики, отделки и цены товаров фабрики.");
  return publicPageMetadata({
    path,
    title: page ? brandTitle.replace(/\s*\|\s*Room Design$/i, "") + " — страница " + page + " | Room Design" : brandTitle,
    description: page ? "Ассортимент " + name + " в Room Design, страница " + page + ". Модели, характеристики и фотографии товаров фабрики." : description,
    image: hero && ("src" in hero ? hero.src : hero.image),
    imageAlt: hero && ("alt" in hero ? hero.alt : hero.name),
    robots: profile?.previewOnly || filtered ? { index: false, follow: !profile?.previewOnly } : undefined,
  });
}

function BrandAbout({ profile, name, count }: { profile?: PublicBrandProfile; name: string; count: number }) {
  const facts = profile?.catalogPending ? profile.facts : [...(profile?.facts.slice(0, 2) ?? []), { value: count.toLocaleString("ru-RU"), label: "товаров в Room Design" }, ...(profile?.facts.slice(2) ?? [])];
  return (
    <section className="brand-about" id="brand-catalog" aria-labelledby="brand-about-title">
      <div className="brand-about-intro">
        <div className="brand-about-text">
          <p className="brand-kicker">О фабрике · {name}</p>
          <h2 id="brand-about-title">{profile?.aboutHeadline ?? `О производителе ${name}`}</h2>
          {profile && (typeof profile.aboutText === "string" ? [profile.aboutText] : profile.aboutText)
            .map(paragraph => <p key={paragraph}>{profile.aboutEmphasis
              ? paragraph.split(profile.aboutEmphasis).map((part, index) => index === 0 ? part : <span key={index}><strong>{profile.aboutEmphasis}</strong>{part}</span>)
              : paragraph}</p>)}
          {profile?.timeline && <ol className="brand-timeline">
            {profile.timeline.map(({ year, text }) => <li key={year}><strong>{year}</strong> {text}</li>)}
          </ol>}
          {facts.length > 0 && <dl className="brand-facts">
            {facts.map(fact => <div key={fact.label}><dt>{fact.value}</dt><dd>{fact.label}</dd></div>)}
          </dl>}
          {profile?.factsSource && <p className="brand-facts-source">
            <a href={profile.factsSource} target="_blank" rel="noreferrer">Данные о производстве — по сведениям {name} ↗</a>
          </p>}
        </div>
        {profile && (profile.aboutGallery?.length ? (
          <div className="brand-about-gallery">
            <BrandGallery photos={profile.aboutGallery} brand={name} />
          </div>
        ) : (
          profile.aboutImage.caption ? <figure className="brand-history-figure">
            <img className="brand-about-cover" src={profile.aboutImage.src} alt={profile.aboutImage.alt} loading="lazy" />
            <figcaption>{profile.aboutImage.caption}</figcaption>
          </figure> : profile.aboutImage.mobileSrc ? (
            <picture>
              <source media="(max-width: 540px)" srcSet={profile.aboutImage.mobileSrc} />
              <img className="brand-about-cover" src={profile.aboutImage.src} alt={profile.aboutImage.alt} loading="lazy" />
            </picture>
          ) : <img className="brand-about-cover" src={profile.aboutImage.src} alt={profile.aboutImage.alt} />
        ))}
      </div>
      {profile?.aboutSections?.map((section, index) => {
        const products = section.products?.filter(product => laudarteProduct(product.id)) ?? [];
        const links = [
          ...products.map(product => ({ label: product.label, href: publicProductHref({ source: "laudarte", sourceId: product.id }) })),
          ...(section.links ?? []),
        ];
        return (
          <section key={section.title} className="brand-about-section brand-about-editorial" aria-labelledby={`brand-editorial-${index}`}>
            <h2 id={`brand-editorial-${index}`}>{section.title}</h2>
            {section.entries && <div className="brand-collection-intro">
              {section.entries.map(entry => <article key={entry.title}>
                <h3>{entry.title}</h3>
                <p>{entry.text}</p>
                <ul className="brand-about-links">
                  {entry.links.map(link => <li key={link.href}><Link href={link.href}>{link.label} <span aria-hidden="true">↗</span></Link></li>)}
                </ul>
              </article>)}
            </div>}
            <p>{section.text}</p>
            {!!section.photos?.length && <BrandGallery photos={section.photos} brand={name}
              presentation={section.compactPhotos ? "archive" : "editorial"} />}
            {section.archivePhoto && <BrandGallery photos={[section.archivePhoto]} brand={name} presentation="archive" />}
            {links.length > 0 && <ul className="brand-about-links">
              {links.map(link => <li key={link.href}><Link href={link.href}>{link.label} <span aria-hidden="true">↗</span></Link></li>)}
            </ul>}
          </section>
        );
      })}
      {!!profile?.designers?.length && <section className="brand-about-section brand-designers" id="brand-designers" aria-labelledby="brand-designers-title">
        <h2 id="brand-designers-title">Дизайнеры</h2>
        <div className="rd-designers-grid">{profile.designers.map(designer => <DesignerCard key={designer.href} designer={designer} />)}</div>
      </section>}
      {!!profile?.gallery.length && (
        <section className="brand-about-section" aria-labelledby="brand-gallery-title">
          <h2 id="brand-gallery-title">Как работает фабрика</h2>
          <BrandGallery photos={profile.gallery} brand={name} />
        </section>
      )}
      {!!profile?.resources.length && (
        <section className="brand-about-section" aria-labelledby="brand-resources-title">
          <h2 id="brand-resources-title">{profile.resourcesTitle ?? "Фильм, проекты и каталоги"}</h2>
          <div className="brand-resources">
            {profile.resources.map(resource => (
              <a key={resource.href} href={resource.href} target="_blank" rel="noreferrer">
                {resource.image && <img src={resource.image.src} alt={resource.image.alt} loading="lazy"
                  style={resource.image.fit ? { objectFit: resource.image.fit } : undefined} />}
                <div><h3>{resource.title} <span aria-hidden="true">↗</span></h3><p>{resource.description}</p></div>
              </a>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}

export default async function BrandPage({ params, searchParams }: PageProps) {
  const [{ brand }, search] = await Promise.all([params, searchParams]);
  const host = brand === "calia-italia" || brand === "giovannetti" || brand === saloniSlug ? (await headers()).get("host") : null;
  if (brand === "calia-italia" && isNorrConfiguratorHost(host)) notFound();
  const catalog = await getBrandCatalog(brand, search);
  if (!catalog) notFound();
  const { name, base, profile: brandProfile, hero, types, query, type, sort, stock, collection, collectionName, about, total, filteredCount, chunk, listUrl, startUrl, aboutUrl } = catalog;
  const profile = brand === cattelanSlug && brandProfile
    ? { ...brandProfile, designers: cattelanBrandDesigners() } : brandProfile;
  const logo = publicBrandLogo(brand);
  const ceramicBrand = isCeramicBrand(brand);
  const brandsHref = ceramicBrand ? "/catalog/brands?category=porcelain" : "/catalog/brands";
  const configuratorHref = brand === "calia-italia" && caliaConfiguratorEnabled(host)
    ? caliaConfiguratorHref
    : brand === "giovannetti" && giovannettiConfiguratorEnabled(host) ? "/catalog/configurator/giovannetti"
    : brand === saloniSlug && saloniConfiguratorEnabled() ? saloniFurnitureFactory.href
    : furnitureConfiguratorFactories.find(factory => factory.value === brand)?.href;
  const titleInLogo = Boolean(logo && profile?.titleInLogo);
  const catalogPending = profile?.catalogPending;
  const cubic = brand === saloniSlug ? await loadSaloniProduct("cubic") : null;

  return (
    <main className={`public-catalog-shell brand-page${ceramicBrand ? " brand-page--ceramic" : ""}${configuratorHref ? " brand-page--configurator" : ""}${catalogPending ? " brand-page--editorial" : ""}`}>
      <SiteNavigation section="brands" />
      <div className="brand-container">
        <nav className="brand-breadcrumb" aria-label="Возврат к списку брендов">
          <Link href={brandsHref}><span aria-hidden="true">← </span>Все бренды</Link>
        </nav>
        <section className={profile ? "brand-hero brand-hero--profile" : "brand-hero"} aria-labelledby="brand-title">
          <div className="brand-hero-text">
            <div className={titleInLogo ? "brand-identity brand-identity--logo-title" : "brand-identity"}>
              {logo ? <div className={profile?.logoInset ? "brand-identity-logo brand-identity-logo--inset" : "brand-identity-logo"}><img src={logo} alt={name} /></div> : profile ? null : <strong>{name}</strong>}
              {profile && (
                <div className="brand-identity-copy">
                  {catalogPending && <p className="brand-kicker">{profile.origin.join(" · ")}</p>}
                  <h1 id="brand-title" className={titleInLogo && !profile.manufacturer ? "sr-only" : undefined}>
                    {profile.manufacturer ? <>{profile.manufacturer}<span className="sr-only"> {name}</span></> : profile.heading ?? name}
                  </h1>
                  {!catalogPending && <p>{profile.origin.map(line => <span key={line}>{line}</span>)}</p>}
                </div>
              )}
            </div>
            {!profile && <h1 id="brand-title">{name}</h1>}
            {profile?.tagline && <p className="brand-hero-tagline">{profile.tagline}</p>}
            {profile && <p>{profile.intro}</p>}
            {catalogPending ? <div className="brand-hero-actions">
              <a className="brand-hero-cta" href="#brand-catalog">О фабрике <span aria-hidden="true">↓</span></a>
              {!!profile?.designers?.length && <a className="brand-hero-author-link" href="#brand-designers">Дизайнеры</a>}
            </div> : <Link className="brand-hero-cta" href={`${listUrl}#brand-catalog`}>Смотреть товары <span aria-hidden="true">↓</span></Link>}
          </div>
          {hero && <div className="brand-hero-image">
            {"src" in hero
              ? <>{hero.mobileSrc ? <picture>
                <source media="(max-width: 540px)" srcSet={hero.mobileSrc} />
                <img src={hero.src} alt={hero.alt} fetchPriority="high" />
              </picture> : <img src={hero.src} alt={hero.alt} fetchPriority="high" />}
                <p><span>В фокусе</span> {cubic ? <Link href={publicProductHref(cubic)}>{hero.caption}</Link> : hero.caption}</p></>
              : <img src={hero.image} alt={hero.name} fetchPriority="high" />}
          </div>}
        </section>
        <nav className="brand-tabs" aria-label={`Страница ${name}`}>
          {catalogPending ? <a href="#brand-catalog" aria-current="page">О фабрике</a> : <>
            <Link href={listUrl} scroll={false} aria-current={about ? undefined : "page"}>Товары</Link>
            <Link href={aboutUrl} scroll={false} aria-current={about ? "page" : undefined}>О фабрике</Link>
            {brand === cattelanSlug && !!profile?.designers?.length && <Link href={`${aboutUrl}#brand-designers`}>Дизайнеры</Link>}
          </>}
          {ceramicBrand ? <ConfiguratorLink className="brand-configurator" /> :
            configuratorHref && <ConfiguratorLink className="brand-configurator" href={configuratorHref}>Конфигуратор фабрики</ConfiguratorLink>}
          {profile && <a className="brand-official" href={profile.officialUrl} target="_blank" rel="noreferrer">Сайт производителя <span aria-hidden="true">↗</span></a>}
        </nav>
        {about ? <BrandAbout profile={profile} name={name} count={total} /> : (
          <section className="brand-catalog" id="brand-catalog" aria-labelledby="brand-catalog-title">
            <div className="brand-catalog-heading">
              <h2 id="brand-catalog-title">{collectionName ? `Коллекция ${collectionName}` : `Товары ${name}`}</h2>
              <p aria-live="polite">Товаров <strong>{filteredCount.toLocaleString("ru-RU")}</strong>{filteredCount !== total && ` из ${total.toLocaleString("ru-RU")}`}</p>
            </div>
            {profile?.catalogIntro && <p className="brand-catalog-intro">{profile.catalogIntro}</p>}
            {!total && profile?.emptyCatalogText ? <p className="brand-empty">{profile.emptyCatalogText}</p> : <>
              <BrandFilters unpriced={isLightingBrand(brand)} sortOptions={isLightingBrand(brand) ? sortOptions.filter(option => !option.value.startsWith("price")) : sortOptions} {...{ base, types, query, type, sort, stock, collection }} />
              <BrandProductList key={listUrl} initial={chunk} listUrl={listUrl} startUrl={startUrl} />
            </>}
          </section>
        )}
      </div>
      <footer className="brand-footer">
        <div className="brand-container">
          <Link href="/" className="brand-wordmark">ROOM DESIGN</Link>
          <Link href={brandsHref}>Все бренды <span aria-hidden="true">→</span></Link>
        </div>
      </footer>
    </main>
  );
}
