import { publicPageMetadata } from "@/lib/public-seo";
import { matchesBrandName } from "@/lib/catalog-brand-search";
import SiteNavigation from "@/app/site-navigation";
import { loadPublicFurnitureSnapshot } from "@/lib/public-furniture-catalog-snapshot";
import { publicBrandHref, publicBrandSlug } from "@/lib/public-catalog";
import { publicBrandDirectory, publicBrandLogo } from "@/lib/public-brand-profiles";
import { loadPublicCeramicCatalog } from "@/lib/public-ceramic-catalog";
import { CatalogCategoryControls, catalogCategories, type CatalogCategory } from "../catalog-category-controls";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import BrandsDirectorySearch from "./brands-directory-search";

export const metadata: Metadata = publicPageMetadata({
  path: "/catalog/brands",
  title: "Бренды мебели, света и керамогранита | Room Design",
  description: "Найдите фабрику в каталоге Room Design. Откройте страницу бренда, чтобы посмотреть ассортимент мебели, светильников или керамогранита.",
  image: "/images/room-design/magazine/arco.webp",
});

function brandsHref(category: CatalogCategory, query: string) {
  const params = new URLSearchParams({ category });
  if (query) params.set("q", query);
  return `/catalog/brands?${params}`;
}

async function loadBrandNames(category: CatalogCategory) {
  if (category === "furniture") {
    const { products } = await loadPublicFurnitureSnapshot();
    return publicBrandDirectory(products);
  }

  const products = await loadPublicCeramicCatalog();
  return new Map(products.map(({ brand }) => [publicBrandSlug(brand), brand]));
}

async function BrandGrid({ category, query }: { category: CatalogCategory; query: string }) {
  const brands = await loadBrandNames(category).catch(() => null);
  if (brands === null) {
    return (
      <p className="brands-directory-status" role="status">
        {category === "porcelain" ? "Каталог керамогранита временно недоступен." : "Каталог мебели и света временно недоступен."}
      </p>
    );
  }

  const results = [...brands]
    .filter(([, name]) => matchesBrandName(name, query))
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
  const selected = catalogCategories.find(({ id }) => id === category)?.id ?? "furniture";

  return (
    <main className="public-catalog-shell brands-directory">
      <SiteNavigation section="brands" />
      <h1 className="brands-directory-heading">Бренды</h1>
      <CatalogCategoryControls selected={selected} label="Категории брендов"
        furnitureHref={brandsHref("furniture", query)} porcelainHref={brandsHref("porcelain", query)}>
        <BrandsDirectorySearch key={selected} category={selected} query={query} />
      </CatalogCategoryControls>
      <div className="brands-directory-results">
        <Suspense key={selected} fallback={<p className="brands-directory-status" role="status">Загружаем бренды…</p>}>
          <BrandGrid category={selected} query={query} />
        </Suspense>
      </div>
    </main>
  );
}
