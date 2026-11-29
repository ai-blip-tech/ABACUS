import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadFurnitureCatalog, type FurnitureCatalogProduct } from "@/lib/furniture-catalog";
import { matchesCatalogType } from "@/lib/catalog-filter";
import {
  normalizeCatalogText, publicBrandHref, publicBrandProducts,
  publicBrandTypes, publicProductHref, publicProductType,
} from "@/lib/public-catalog";
import { publicBrandLogo, publicBrandProfile, type PublicBrandProfile } from "@/lib/public-brand-profiles";
import CatalogScrollMemory from "../../catalog-scroll-memory";
import BrandFilters from "./brand-filters";
import BrandGallery from "./brand-gallery";
import "./brand-page.css";

const pageSize = 9;
const sortOptions = [
  { value: "", label: "Подборка Room Design" },
  { value: "price-asc", label: "Сначала дешевле" },
  { value: "price-desc", label: "Сначала дороже" },
  { value: "name", label: "По названию" },
];
const typeLabels: Record<string, string> = {
  armchair: "Кресла", chair: "Стулья", sofa: "Диваны", dining_table: "Обеденные столы",
  coffee_table: "Журнальные столы", desk_table: "Письменные и туалетные столы",
  console: "Консоли", shoe_rack: "Обувницы", bed: "Кровати", rug: "Ковры",
  light: "Светильники", cabinet: "Шкафы", dresser: "Комоды", nightstand: "Прикроватные тумбы",
  tv_stand: "ТВ-тумбы", shelving: "Стеллажи", shelf: "Полки",
};
const tableTypes = ["dining_table", "coffee_table", "desk_table"];
type PageProps = {
  params: Promise<{ brand: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function brandData(slug: string) {
  const { products } = await loadFurnitureCatalog();
  const items = publicBrandProducts(products, slug);
  return { items, name: items[0]?.brand || "" };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { brand } = await params;
  const { name } = await brandData(brand);
  if (!name) return {};
  return {
    title: `${name}: мебель и товары | Room Design`,
    description: `Весь опубликованный ассортимент ${name} в каталоге Room Design.`,
    alternates: { canonical: `https://roomdesign.com.ru${publicBrandHref(name)}` },
  };
}

function brandTypes(items: FurnitureCatalogProduct[]) {
  const types = publicBrandTypes(items).map(({ type, name }) => ({ type: type as string, name: typeLabels[type] || name }));
  if (types.some(({ type }) => tableTypes.includes(type))) types.push({ type: "tables", name: "Столы" });
  return types.sort((first, second) => first.name.localeCompare(second.name, "ru-RU"));
}

function filterProducts(items: FurnitureCatalogProduct[], query: string, type: string, stock: boolean) {
  const terms = normalizeCatalogText(query).split(" ").filter(Boolean);
  const acceptedTypes = type === "tables" ? tableTypes : [type];
  return items.filter(product => {
    if (stock && !product.available) return false;
    if (type && !acceptedTypes.some(value => matchesCatalogType(product, value, product._trail || ""))) return false;
    const searchable = normalizeCatalogText([product.name, product.article, product.brand, product.subtype].join(" "));
    return terms.every(term => searchable.includes(term));
  });
}

function sortProducts(products: FurnitureCatalogProduct[], sort: string, profile?: PublicBrandProfile) {
  if (sort === "name") return products.sort((first, second) => first.name.localeCompare(second.name, "ru"));
  if (sort === "price-asc" || sort === "price-desc") {
    return products.sort((first, second) => {
      if (first.price <= 0 || second.price <= 0) return Number(second.price > 0) - Number(first.price > 0);
      return sort === "price-asc" ? first.price - second.price : second.price - first.price;
    });
  }
  if (!profile?.featuredSourceIds.length) return products;
  const ranks = new Map(profile.featuredSourceIds.map((id, index) => [id, index]));
  const rank = (product: FurnitureCatalogProduct) => ranks.get(`${product.source}:${product.sourceId}`) ?? ranks.size;
  return products.sort((first, second) => rank(first) - rank(second));
}

function BrandAbout({ profile, name, count }: { profile?: PublicBrandProfile; name: string; count: number }) {
  const facts = [...(profile?.facts.slice(0, 2) ?? []), { value: count.toLocaleString("ru-RU"), label: "товаров в Room Design" }, ...(profile?.facts.slice(2) ?? [])];
  return (
    <section className="brand-about" id="brand-catalog" aria-labelledby="brand-about-title">
      <div className="brand-about-intro">
        <div className="brand-about-text">
          <p className="brand-kicker">О фабрике · {name}</p>
          <h2 id="brand-about-title">{profile?.aboutHeadline ?? `О производителе ${name}`}</h2>
          {profile && <p>{profile.aboutText}</p>}
          <dl className="brand-facts">
            {facts.map(fact => <div key={fact.label}><dt>{fact.value}</dt><dd>{fact.label}</dd></div>)}
          </dl>
        </div>
        {profile && <img className="brand-about-cover" src={profile.aboutImage.src} alt={profile.aboutImage.alt} />}
      </div>
      {!!profile?.gallery.length && (
        <section className="brand-about-section" aria-labelledby="brand-gallery-title">
          <h2 id="brand-gallery-title">Как работает фабрика</h2>
          <BrandGallery photos={profile.gallery} brand={name} />
        </section>
      )}
      {!!profile?.resources.length && (
        <section className="brand-about-section" aria-labelledby="brand-resources-title">
          <h2 id="brand-resources-title">Фильм, проекты и каталоги</h2>
          <div className="brand-resources">
            {profile.resources.map(resource => (
              <a key={resource.href} href={resource.href} target="_blank" rel="noreferrer">
                {resource.image && <img src={resource.image.src} alt={resource.image.alt} loading="lazy" />}
                <div><h3>{resource.title} <span aria-hidden="true">↗</span></h3><p>{resource.description}</p></div>
              </a>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}

function BrandProductCard({ product, listUrl }: { product: FurnitureCatalogProduct; listUrl: string }) {
  const href = `${publicProductHref(product)}?from=${encodeURIComponent(listUrl)}`;
  const type = publicProductType(product)?.name;
  const dimensions = [product.widthMm, product.depthMm, product.heightMm];
  return (
    <article className="brand-product-card" id={`product-${encodeURIComponent(product.id)}`}>
      <Link className="brand-product-image" href={href} prefetch={false}>
        {product.image ? <img src={product.image} alt={product.name} loading="lazy" /> : <span>{product.name}</span>}
      </Link>
      <p className={`brand-stock ${product.available ? "brand-in-stock" : ""}`}>{product.available ? "В наличии" : "Под заказ"}</p>
      {type && <p className="brand-product-category">{type}</p>}
      <h3><Link href={href} prefetch={false}>{product.name}</Link></h3>
      {dimensions.some(Boolean) && <p className="brand-product-dimensions">{dimensions.map(value => value || "—").join(" × ")} мм</p>}
      {product.article && <p className="brand-product-article">Арт. {product.article}</p>}
      <strong>{product.price > 0 ? `${product.price.toLocaleString("ru-RU")} ₽` : "Цена по запросу"}</strong>
      <Link className="brand-view" href={href} prefetch={false} aria-label={`Посмотреть товар ${product.name} ${product.article}`}>
        Посмотреть <span aria-hidden="true">↗</span>
      </Link>
    </article>
  );
}

export default async function BrandPage({ params, searchParams }: PageProps) {
  const [{ brand }, search] = await Promise.all([params, searchParams]);
  const { items, name } = await brandData(brand);
  if (!items.length) notFound();

  const profile = publicBrandProfile(brand);
  const logo = publicBrandLogo(brand);
  const base = publicBrandHref(name);
  const types = brandTypes(items);
  const query = typeof search.q === "string" ? search.q.trim().slice(0, 100) : "";
  const type = typeof search.type === "string" && types.some(option => option.type === search.type) ? search.type : "";
  const sort = typeof search.sort === "string" && sortOptions.some(option => option.value === search.sort) ? search.sort : "";
  const stock = search.stock === "1";
  const about = search.tab === "about";
  const filtered = about ? [] : sortProducts(filterProducts(items, query, type, stock), sort, profile);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rawPage = typeof search.page === "string" ? Number(search.page) : 1;
  const page = Number.isFinite(rawPage) ? Math.min(pages, Math.max(1, Math.floor(rawPage))) : 1;
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hero = profile?.hero ?? items.find(product => product.image);

  function listHref(target: number, aboutTab = false) {
    const filters = new URLSearchParams();
    if (query) filters.set("q", query);
    if (type) filters.set("type", type);
    if (sort) filters.set("sort", sort);
    if (stock) filters.set("stock", "1");
    if (target > 1) filters.set("page", String(target));
    if (aboutTab) filters.set("tab", "about");
    return filters.size ? `${base}?${filters}` : base;
  }

  const listUrl = listHref(page);
  const productsTabUrl = listHref(about && Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : page);
  const pageNumbers = Array.from({ length: pages }, (_, index) => index + 1)
    .filter(value => value === 1 || value === pages || Math.abs(value - page) <= 2);

  return (
    <main className="public-catalog-shell brand-page">
      {!about && <CatalogScrollMemory listUrl={listUrl} />}
      <header className="brand-masthead">
        <div className="brand-container">
          <Link href="/" className="brand-wordmark">ROOM DESIGN</Link>
          <nav><Link href="/catalog">Каталог</Link><Link href="/catalog/brands">Все производители</Link></nav>
        </div>
      </header>
      <div className="brand-container">
        <nav className="brand-breadcrumb" aria-label="Навигация">
          <Link href="/catalog/brands">Производители</Link><span aria-hidden="true">›</span><span aria-current="page">{name}</span>
        </nav>
        <section className={profile ? "brand-hero brand-hero--profile" : "brand-hero"} aria-labelledby="brand-title">
          <div className="brand-hero-text">
            <div className="brand-identity">
              {logo ? <div className="brand-identity-logo"><img src={logo} alt={name} /></div> : <strong>{name}</strong>}
              {profile && (
                <div className="brand-identity-copy">
                  <h1 id="brand-title">{profile.manufacturer}<span className="sr-only"> {name}</span></h1>
                  <p>{profile.origin.map(line => <span key={line}>{line}</span>)}</p>
                </div>
              )}
            </div>
            {!profile && <h1 id="brand-title">{name}</h1>}
            {profile && <p>{profile.intro}</p>}
            <Link className="brand-hero-cta" href={`${productsTabUrl}#brand-catalog`}>Смотреть товары <span aria-hidden="true">↓</span></Link>
          </div>
          {hero && <div className="brand-hero-image">
            {"src" in hero
              ? <><img src={hero.src} alt={hero.alt} fetchPriority="high" /><p><span>В фокусе</span> {hero.caption}</p></>
              : <img src={hero.image} alt={hero.name} fetchPriority="high" />}
          </div>}
        </section>
        <nav className="brand-tabs" aria-label={`Страница ${name}`}>
          <Link href={productsTabUrl} scroll={false} aria-current={about ? undefined : "page"}>Товары</Link>
          <Link href={listHref(page, true)} scroll={false} aria-current={about ? "page" : undefined}>О фабрике</Link>
          {profile && <a className="brand-official" href={profile.officialUrl} target="_blank" rel="noreferrer">Сайт производителя <span aria-hidden="true">↗</span></a>}
        </nav>
        {about ? <BrandAbout profile={profile} name={name} count={items.length} /> : (
          <section className="brand-catalog" id="brand-catalog" aria-labelledby="brand-catalog-title">
            <div className="brand-catalog-heading">
              <h2 id="brand-catalog-title">Товары {name}</h2>
              <p aria-live="polite">Товаров <strong>{filtered.length.toLocaleString("ru-RU")}</strong>{filtered.length !== items.length && ` из ${items.length.toLocaleString("ru-RU")}`}</p>
            </div>
            <BrandFilters {...{ base, types, sortOptions, query, type, sort, stock }} />
            {visible.length ? (
              <div className="brand-products">{visible.map(product => <BrandProductCard key={product.id} product={product} listUrl={listUrl} />)}</div>
            ) : (
              <p className="brand-empty">По вашему запросу ничего не найдено.</p>
            )}
            {pages > 1 && <nav className="brand-pagination" aria-label="Страницы каталога">
              {page > 1 && <Link href={`${listHref(page - 1)}#brand-catalog`}>← Назад</Link>}
              {pageNumbers.map((value, index) => <span key={value}>
                {index > 0 && value - pageNumbers[index - 1] > 1 && <i aria-hidden="true">…</i>}
                <Link href={`${listHref(value)}#brand-catalog`} aria-current={value === page ? "page" : undefined}>{value}</Link>
              </span>)}
              {page < pages && <Link href={`${listHref(page + 1)}#brand-catalog`}>Далее →</Link>}
            </nav>}
          </section>
        )}
      </div>
      <footer className="brand-footer">
        <div className="brand-container">
          <Link href="/" className="brand-wordmark">ROOM DESIGN</Link>
          <Link href="/catalog/brands">Все производители <span aria-hidden="true">→</span></Link>
        </div>
      </footer>
    </main>
  );
}
