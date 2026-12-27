import { porcelainDescription, publicPageMetadata } from "@/lib/public-seo";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { catalogCollectionsHref, catalogCollectionSiteMode, visibleEditorialCollections } from "@/lib/editorial-catalog-collections";
import { readPublicFurnitureFirstPage } from "@/lib/public-furniture-catalog-snapshot";
import { ceramicBrandProfiles } from "@/lib/ceramic-brands";
import { publicBrandLogo } from "@/lib/public-brand-profiles";
import { furnitureBrandId } from "@/lib/furniture-catalog-navigation";
import { giovannettiHref, giovannettiLogo, giovannettiName } from "@/lib/giovannetti";
import { isRoomId } from "@/public/in-my-room/project-store.mjs";
import FurnitureCatalogPage from "../furniture-catalog-page";

type CatalogPageProps = {
  searchParams: Promise<{ type?: string | string[]; brand?: string | string[]; designs?: string | string[]; layoutPicker?: string | string[] }>;
};

const catalogSections = {
  mirror: { title: "Зеркала", description: "Настенные и напольные зеркала разных фабрик в каталоге Room Design. Сравните размеры, форму и отделку." },
  dresser: { title: "Комоды", description: "Комоды разных фабрик в Room Design. Сравните размеры, материалы и варианты отделки и подберите модель для своего интерьера." },
  tv_stand: { title: "ТВ-тумбы", description: "ТВ-тумбы разных фабрик в Room Design. Сравните габариты, отделку и варианты хранения, чтобы подобрать модель для гостиной." },
  porcelain: { title: "Плитка и керамогранит", description: porcelainDescription },
  all: { title: "Каталог товаров", description: "Мебель, свет и керамогранит разных фабрик в каталоге Room Design. Сравните характеристики, цены и наличие." },
};

function catalogSection(type?: string | string[]) {
  return type === "dresser" || type === "tv_stand" || type === "porcelain" || type === "mirror" ? type : "all";
}

export async function generateMetadata({ searchParams }: CatalogPageProps): Promise<Metadata> {
  const section = catalogSection((await searchParams).type);
  const { title, description } = catalogSections[section];
  return publicPageMetadata({
    path: section === "all" ? "/catalog" : "/catalog?type=" + section,
    title: title + " | Room Design",
    description,
    image: section === "porcelain" ? "/catalog-brand-photos/ceramics/ascale.webp" : "/images/room-design/magazine/modules.webp",
  });
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const [{ type, brand, designs, layoutPicker }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const pickerId = typeof layoutPicker === "string" && isRoomId(layoutPicker) ? layoutPicker : undefined;
  const initialCategory = pickerId ? "all" : catalogSection(type);
  const collectionsLink = visibleEditorialCollections(catalogCollectionSiteMode(requestHeaders.get("host"))).length > 0
    ? <a key="collections" className="room-catalog-home room-catalog-collections-link" href={catalogCollectionsHref}>Подборки</a>
    : undefined;
  if (initialCategory === "porcelain") {
    const initialBrandId = typeof brand === "string" && brand.trim() ? furnitureBrandId(brand) : undefined;
    const initialDesigns = [...new Set((Array.isArray(designs) ? designs : designs ? [designs] : [])
      .map(value => value.trim()).filter(Boolean))];
    const ceramicLogos = Object.fromEntries(Object.keys(ceramicBrandProfiles).map(slug => [slug, publicBrandLogo(slug)]));
    return <FurnitureCatalogPage key={JSON.stringify([initialBrandId, initialDesigns])} initialCategory={initialCategory}
      initialBrandId={initialBrandId} initialDesigns={initialDesigns} headerAction={collectionsLink} ceramicLogos={ceramicLogos} surfaceOnly surfaceDetails />;
  }
  const firstPage = initialCategory === "all" ? await readPublicFurnitureFirstPage() : undefined;
  const editorialBrand = { href: giovannettiHref, logo: giovannettiLogo, name: giovannettiName };
  return <FurnitureCatalogPage key={pickerId ?? initialCategory} initialCategory={initialCategory} initialPage={firstPage} layoutPickerId={pickerId}
    headerAction={collectionsLink} editorialBrand={editorialBrand} />;
}
