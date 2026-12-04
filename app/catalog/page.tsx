import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { catalogCollectionsHref, catalogCollectionSiteMode, visibleEditorialCollections } from "@/lib/editorial-catalog-collections";
import FurnitureCatalogPage from "../furniture-catalog-page";

export const metadata: Metadata = { title: "Каталог мебели | Room Design" };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const [{ type }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const collectionsLink = visibleEditorialCollections(catalogCollectionSiteMode(requestHeaders.get("host"))).length > 0
    ? <Link className="room-catalog-home room-catalog-collections-link" href={catalogCollectionsHref} prefetch={false}>Подборки</Link>
    : undefined;
  return <FurnitureCatalogPage initialCategory={type === "dresser" || type === "tv_stand" ? type : "all"} headerAction={collectionsLink} />;
}
