import type { Metadata } from "next";
import { headers } from "next/headers";
import { catalogCollectionsHref, catalogCollectionSiteMode, visibleEditorialCollections } from "@/lib/editorial-catalog-collections";
import { readPublicFurnitureFirstPage } from "@/lib/public-furniture-catalog-snapshot";
import { giovannettiHref, giovannettiLogo, giovannettiName } from "@/lib/giovannetti";
import FurnitureCatalogPage from "../furniture-catalog-page";

export const metadata: Metadata = { title: "Каталог мебели | Room Design" };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const [{ type }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const collectionsLink = visibleEditorialCollections(catalogCollectionSiteMode(requestHeaders.get("host"))).length > 0
    ? <a className="room-catalog-home room-catalog-collections-link" href={catalogCollectionsHref}>Подборки</a>
    : undefined;
  const initialCategory = type === "dresser" || type === "tv_stand" ? type : "all";
  const firstPage = initialCategory === "all" ? await readPublicFurnitureFirstPage() : undefined;
  const editorialBrand = { href: giovannettiHref, logo: giovannettiLogo, name: giovannettiName };
  return <FurnitureCatalogPage key={initialCategory} initialCategory={initialCategory} initialPage={firstPage}
    headerAction={collectionsLink} editorialBrand={editorialBrand} />;
}
