import { publicPageMetadata } from "@/lib/public-seo";
import SiteNavigation from "@/app/site-navigation";
import { isCeramicBrand } from "@/lib/ceramic-brands";
import { matchesCatalogType } from "@/lib/catalog-filter";
import { loadPublicFurnitureSnapshot } from "@/lib/public-furniture-catalog-snapshot";
import { normalizeCatalogText, publicBrandHref, publicBrandSlug } from "@/lib/public-catalog";
import { publicBrandDirectory, publicBrandLogo } from "@/lib/public-brand-profiles";
import { loadSurfaceCatalog } from "@/lib/surface-catalog";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import BrandsDirectorySearch from "./brands-directory-search";
import "@/room-design-planner/furniture-in-my-room.css";
import "./brands-directory.css";

export const metadata: Metadata = publicPageMetadata({
  path: "/catalog/brands",
  title: "Бренды мебели, света и керамогранита | Room Design",
  description: "Найдите фабрику в каталоге Room Design. Откройте страницу бренда, чтобы посмотреть ассортимент мебели, светильников или керамогранита.",
  image: "/images/room-design/magazine/arco.webp",
});

const categories = [
  { id: "furniture", label: "Мебель и свет" },
  { id: "porcelain", label: "Керамогранит" },
] as const;

type Category = (typeof categories)[number]["id"];

function brandsHref(category: Category, query: string) {
  const params = new URLSearchParams({ category });
  if (query) params.set("q", query);
  return `/catalog/brands?${params}`;
}

async function loadBrandNames(category: Category) {
  if (category === "furniture") {
    const { products } = await loadPublicFurnitureSnapshot();
    return publicBrandDirectory(products);
  }

  const products = await loadSurfaceCatalog();
  return new Map(products
    .filter(product => matchesCatalogType(product, "porcelain", product._trail || ""))
    .map(({ brand }) => [publicBrandSlug(brand), brand] as const)
    .filter(([slug]) => isCeramicBrand(slug)));
}

const normalizeBrand = (value: string) => normalizeCatalogText(value.toLocaleLowerCase("ru").replaceAll("ø", "o"));

async function BrandGrid({ category, query }: { category: Category; query: string }) {
  const brands = await loadBrandNames(category).catch(() => null);
  if (brands === null) {
    return (
      <p className="brands-directory-status" role="status">
        {category === "porcelain" ? "Каталог керамогранита временно недоступен." : "Каталог мебели и света временно недоступен."}
      </p>
    );
  }

  const terms = normalizeBrand(query).split(" ").filter(Boolean);
  const results = [...brands]
    .filter(([, name]) => !query || (terms.length > 0 && terms.every(term => normalizeBrand(name).includes(term))))
    .sort(([, first], [, second]) => first.localeCompare(second, "ru"));
  if (!results.length) {
    return (
      <p className="brands-directory-status" role="status">
        {query ? "Бренды не найдены." : "В этой категории пока нет брендов."}
      </p>
    );
  }

  return (
    <section className="brands-directory-grid" aria-label={
      category === "porcelain" ? "Бренды керамогранита" : "Бренды мебели и света"
    }>
      {results.map(([slug, name]) => {
        const logo = publicBrandLogo(slug);
        const href = publicBrandHref(name);

        return (
          <Link href={href} key={slug} className="brands-directory-card" data-brand={slug}>
            <span className="brands-directory-logo" aria-hidden="true">
              {logo ? <img src={logo} alt="" /> : <b>{name.slice(0, 2)}</b>}
            </span>
            <span className="brands-directory-name">{name}</span>
          </Link>
        );
      })}
    </section>
  );
}

export default async function BrandsPage({ searchParams }: {
  searchParams: Promise<{ category?: string | string[]; q?: string | string[] }>;
}) {
  await connection();
  const { category, q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const selected = categories.find(({ id }) => id === category)?.id ?? "furniture";

  return (
    <main className="public-catalog-shell brands-directory">
      <SiteNavigation section="brands" />
      <h1 className="brands-directory-heading">Бренды</h1>
      <nav className="brands-directory-categories" aria-label="Категории брендов">
        {categories.map(({ id, label }) => (
          <Link
            key={id}
            href={brandsHref(id, query)}
            className="rd-in-my-room-trigger"
            prefetch={false}
            scroll={false}
            aria-current={selected === id ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
        <BrandsDirectorySearch key={selected} category={selected} query={query} />
      </nav>
      <div className="brands-directory-results">
        <Suspense key={selected} fallback={<p className="brands-directory-status" role="status">Загружаем бренды…</p>}>
          <BrandGrid category={selected} query={query} />
        </Suspense>
      </div>
    </main>
  );
}
