import francoMarabelli from "@/assets/brands/laudarte/designers/franco-marabelli.webp";
import olgaPodolskaya from "@/assets/brands/laudarte/designers/olga-podolskaya.webp";
import giovanniMalerba from "@/assets/brands/laudarte/designers/giovanni-maria-malerba-di-busca.webp";
import mingottiGiordano from "@/assets/brands/laudarte/designers/mingotti-e-giordano-architetti.webp";
import { loadFurnitureCatalog, type FurnitureCatalogProduct } from "./furniture-catalog.ts";
import { lumenCatalogEnabled, lumenProductTypes } from "./lumen-center-catalog.ts";
import { lumenDesignerCards, lumenDesignerForProduct, lumenDesignerProfile, type DesignerCardData } from "./lumen-center-designers.ts";
import { lumenProductsByDesigner } from "./lumen-center-source.ts";
import { publicBrandSlug, publicProductHref } from "./public-catalog.ts";

export type PublicDesignerCard = Omit<DesignerCardData, "image" | "originalName">
  & Partial<Pick<DesignerCardData, "originalName">>
  & { image?: DesignerCardData["image"] & { monochrome?: boolean } };
type PublicDesignerProfile = PublicDesignerCard & {
  bio: string;
  factories: readonly { name: string; source: string }[];
  more?: { label: string; href: string };
};

const laudarteFactory = { name: "Laudarte", source: "https://www.laudarteitalia.com/downloads/" };
const memoryUrl = "https://www.laudarteitalia.com/en/product/memory";
const rasmussenHref = "/catalog/brands/lumen-center/designers/brian-rasmussen";
const additionalFactories = new Map([[rasmussenHref, [{ ...laudarteFactory, source: `${memoryUrl}/` }]]]);
const designerByFactoryProductUrl = new Map([
  [memoryUrl, rasmussenHref],
  [`${memoryUrl}-2`, rasmussenHref],
]);

const laudarteDesigners: Record<string, Pick<PublicDesignerProfile, "name" | "originalName" | "role" | "bio" | "image" | "more">> = {
  "franco-marabelli": {
    name: "Франко Марабелли",
    originalName: "Franco Marabelli",
    role: "Архитектор, дизайнер и сценограф",
    bio: "Проектировал магазины Элио Фьоруччи, в том числе в Милане и Нью-Йорке. В настольной Rock он превратил традиционную мозаику из камня, раковин и перламутра в строгий геометрический рисунок.",
    image: { src: francoMarabelli.src, alt: "Франко Марабелли на Fashion Film Festival Milano" },
    more: { label: "Фото: Fashion Film Festival Milano", href: "https://fashionfilmfestivalmilano.com/gallery-premiere-film-fiorucci/" },
  },
  "olga-podolskaya": {
    name: "Ольга Подольская",
    originalName: "Olga Podolskaya",
    role: "Дизайнер интерьеров и предметов",
    bio: "В Lumière Подольская переосмыслила французскую неоклассическую люстру: открытые лампы на латунном кольце напоминают свечи. У настольной Candy другой характер: округлые формы и цветное стекло отсылают к дизайну середины XX века.",
    image: { src: olgaPodolskaya.src, alt: "Портрет Ольги Подольской" },
    more: { label: "Фото: Design Mate", href: "https://design-mate.ru/read/an-experience/design-as-business/kod-objects--design-as-business" },
  },
  "giovanni-maria-malerba-di-busca": {
    name: "Джованни Мария Малерба ди Буска",
    originalName: "Giovanni Maria Malerba Di Busca",
    role: "Архитектор и предметный дизайнер",
    bio: "Работал с ювелирными украшениями, интерьерами и скульптурой. В мозаичной лампе Ulmus эта работа с материалом особенно заметна. По данным Laudarte, Ulmus использовали в вестибюле отеля King George в Афинах.",
    image: { src: giovanniMalerba.src, alt: "Портрет Джованни Марии Малербы ди Буска" },
    more: { label: "Фото: Val d’Orcia Art Festival", href: "https://www.valdorciaartfestival.com/wp-content/uploads/2026/02/Catalogo-Val-d-orcia-festival-31.1.26.pdf#page=10" },
  },
  "mingotti-e-giordano-architetti": {
    name: "Mingotti e Giordano Architetti",
    role: "Архитектурная студия",
    bio: "Миланская студия Андреа Минготти и Филиппо Джордано. В Modulaire рифлёный хрусталь напоминает трубки неоновых светильников; в Roseaux студия переосмыслила мотив «ложного бамбука» Жака Адне.",
    image: { src: mingottiGiordano.src, alt: "Групповой портрет студии Mingotti e Giordano Architetti", caption: "Команда Mingotti e Giordano Architetti" },
    more: { label: "Фото: Mingotti e Giordano Architetti", href: "https://www.mingottigiordano.com/about" },
  },
};

function laudarteDesignerProfile(slug: string): PublicDesignerProfile {
  const profile = laudarteDesigners[slug];
  return {
    ...profile,
    image: profile.image && { ...profile.image, monochrome: true },
    brand: laudarteFactory.name,
    href: `/catalog/brands/laudarte/designers/${slug}`,
    factories: [laudarteFactory],
  };
}

export function publicDesignerProfile(brand: string, slug: string): PublicDesignerProfile | undefined {
  if (brand === "laudarte" && Object.hasOwn(laudarteDesigners, slug)) {
    return laudarteDesignerProfile(slug);
  }
  if (brand === "lumen-center" && lumenCatalogEnabled()) {
    const profile = lumenDesignerProfile(slug);
    if (profile) {
      const factories = [{ name: "Lumen Center", source: profile.source }, ...(additionalFactories.get(profile.href) ?? [])];
      return { ...profile, brand: factories.map(factory => factory.name).join(", "), factories };
    }
  }
}

export function publicDesignerCards(): PublicDesignerCard[] {
  const lumenCards = lumenCatalogEnabled() ? lumenDesignerCards() : [];
  return [
    ...lumenCards.map(card => {
      const factories = additionalFactories.get(card.href);
      return factories ? { ...card, brand: [card.brand, ...factories.map(factory => factory.name)].join(", ") } : card;
    }),
    ...Object.keys(laudarteDesigners).map(laudarteDesignerProfile),
  ];
}

export function publicCatalogDesigner(product: FurnitureCatalogProduct) {
  if (product.source === "lumen-center") {
    return publicDesignerProfile("lumen-center", lumenDesignerForProduct(product.sourceId));
  }

  const url = URL.parse(product.url);
  const factoryProductUrl = url && url.origin + url.pathname.replace(/\/$/, "");
  const href = product.parameters.find(parameter => parameter.name === "Профиль дизайнера")?.value
    || (factoryProductUrl ? designerByFactoryProductUrl.get(factoryProductUrl) : undefined);
  const route = href?.match(/^\/catalog\/brands\/([a-z0-9-]+)\/designers\/([a-z0-9-]+)$/);
  if (!route) return;

  const profile = publicDesignerProfile(route[1], route[2]);
  const brand = publicBrandSlug(product.brand);
  return profile?.factories.some(factory => publicBrandSlug(factory.name) === brand) ? profile : undefined;
}

export async function publicDesignerWorks(profile: PublicDesignerProfile, slug: string) {
  const works = profile.factories.some(factory => factory.name === "Lumen Center")
    ? lumenProductsByDesigner(slug).map(product => ({
      href: publicProductHref({ source: "lumen-center", sourceId: product.id }),
      name: `${lumenProductTypes[product.type].name} ${product.model}`,
      image: product.image,
    }))
    : [];
  if (profile.factories.every(factory => factory.name === "Lumen Center")) return works;

  const { products } = await loadFurnitureCatalog().catch(() => ({ products: [] }));
  const matching = products
    .filter(product => product.source !== "lumen-center" && publicCatalogDesigner(product)?.href === profile.href)
    .map(product => ({ href: publicProductHref(product), name: product.name, image: product.image }));
  return [...works, ...new Map(matching.map(work => [work.href, work])).values()];
}
