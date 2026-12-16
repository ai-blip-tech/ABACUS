import type { Metadata } from "next";
import { headers } from "next/headers";
import { catalogCollectionsHref, catalogCollectionSiteMode, visibleEditorialCollections } from "@/lib/editorial-catalog-collections";
import { readPublicFurnitureFirstPage } from "@/lib/public-furniture-catalog-snapshot";
import { furnitureBrandId } from "@/lib/furniture-catalog-navigation";
import { giovannettiHref, giovannettiLogo, giovannettiName } from "@/lib/giovannetti";
import FurnitureCatalogPage from "../furniture-catalog-page";

type CatalogPageProps = {
  searchParams: Promise<{ type?: string | string[]; brand?: string | string[] }>;
};

export async function generateMetadata({ searchParams }: CatalogPageProps): Promise<Metadata> {
  const { type } = await searchParams;
  return { title: type === "porcelain" ? "Плитка и керамогранит | Room Design" : "Каталог мебели | Room Design" };
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const [{ type, brand }, requestHeaders] = await Promise.all([searchParams, headers()]);
  if (type === "porcelain") {
    const initialBrandId = typeof brand === "string" && brand.trim() ? furnitureBrandId(brand) : undefined;
    return <FurnitureCatalogPage key={initialBrandId ?? type} initialCategory={type}
      initialBrandId={initialBrandId} surfaceOnly surfaceDetails />;
  }
  const collectionsLink = visibleEditorialCollections(catalogCollectionSiteMode(requestHeaders.get("host"))).length > 0
    ? <a className="room-catalog-home room-catalog-collections-link" href={catalogCollectionsHref}>Подборки</a>
    : undefined;
  const initialCategory = type === "dresser" || type === "tv_stand" ? type : "all";
  const firstPage = initialCategory === "all" ? await readPublicFurnitureFirstPage() : undefined;
  const editorialBrand = { href: giovannettiHref, logo: giovannettiLogo, name: giovannettiName };
  return <FurnitureCatalogPage key={initialCategory} initialCategory={initialCategory} initialPage={firstPage}
    headerAction={collectionsLink} editorialBrand={editorialBrand} />;
}
