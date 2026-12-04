import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { catalogCollectionHref, catalogCollectionSiteMode, editorialCatalogCollections } from "@/lib/editorial-catalog-collections";
import FurnitureCatalogPage from "../furniture-catalog-page";

export const metadata: Metadata = { title: "Каталог мебели | Room Design" };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const [{ type }, requestHeaders] = await Promise.all([searchParams, headers()]);
  return (
    <FurnitureCatalogPage initialCategory={type === "dresser" || type === "tv_stand" ? type : "all"}>
      {catalogCollectionSiteMode(requestHeaders.get("host")) !== "disabled" && (
        <section className="catalog-collection-links" aria-labelledby="catalog-collection-links-title">
          <h2 id="catalog-collection-links-title">Подборки Room Design</h2>
          <ul>{editorialCatalogCollections.map(({ slug, heading }) => (
            <li key={slug}><Link href={catalogCollectionHref(slug)} prefetch={false}>{heading} <span aria-hidden="true">↗</span></Link></li>
          ))}</ul>
        </section>
      )}
    </FurnitureCatalogPage>
  );
}
