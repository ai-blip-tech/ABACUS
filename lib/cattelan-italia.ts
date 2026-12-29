import type { PublicBrandProfile } from "./public-brand-profiles";
import data from "./cattelan-italia-products.json" with { type: "json" };

export const cattelanSlug = "cattelan-italia";
export const cattelanName = "Cattelan Italia";
export const cattelanWebsite = "https://www.cattelanitalia.com/en";
export const cattelanLogo = "/catalog-brand-photos/cattelan-italia/logo.webp";
export const cattelanPreview = () => process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_CATTELAN_PREVIEW === "1";
export const cattelanPublished = () => process.env.NODE_ENV === "production" && process.env.ROOM_DESIGN_CATTELAN_ENABLED === "1";
export const cattelanEnabled = () => cattelanPreview() || cattelanPublished();

export function isCattelanCatalogImage(path: string) {
  return /^\/catalog-brand-photos\/cattelan-italia\/products\/[a-z0-9-]+\/[a-f0-9]{16}\.webp$/.test(path);
}

export function cattelanProfile(): PublicBrandProfile | undefined {
  if (!cattelanEnabled()) return undefined;
  return {
    displayName: cattelanName,
    manufacturer: "Мебельная фабрика",
    logoInset: true,
    previewOnly: cattelanPreview(),
    officialUrl: cattelanWebsite,
    origin: ["Италия", "Карре, провинция Виченца", "С 1979 года"],
    intro: "Столы, стулья, мягкая мебель, свет и зеркала Cattelan Italia. В каталоге собраны модели и исполнения с подтверждёнными ценами.",
    hero: { src: data.brand.hero, alt: data.brand.heroAlt, caption: data.brand.heroAlt + " · Cattelan Italia" },
    featuredSourceIds: data.brand.featured,
    aboutHeadline: "Итальянская мебель из Карре",
    aboutText: [
      "Джорджо и Сильвия Кателлан основали фабрику в 1979 году. Штаб-квартира и шоурум Cattelan Italia находятся в Карре, в провинции Виченца.",
      "В коллекциях фабрики один дизайн часто выпускается в нескольких самостоятельных исполнениях. Например, у столов Atrium встречаются версии со столешницами из керамики и дерева. У каждого исполнения свой набор размеров и отделок.",
      "Ассортимент включает также посадочную мебель, системы хранения, зеркала и светильники. В карточках доступны фотографии фабрики, размеры и исполнения из её прайсов.",
    ],
    aboutImage: { src: data.brand.history, alt: "Семейная история Cattelan Italia", caption: "Из архива Cattelan Italia" },
    facts: [{ value: "1979", label: "год основания" }, { value: "Карре", label: "штаб-квартира и шоурум" }],
    gallery: [],
    metadata: {
      title: "Cattelan Italia — итальянская мебель и свет | Room Design",
      description: "Каталог Cattelan Italia с ценами и фотографиями фабрики. Итальянские обеденные столы, стулья, мягкая мебель, зеркала и свет.",
    },
    resources: [
      { title: "О фабрике", description: "История и материалы производителя.", href: cattelanWebsite + "/identity" },
      { title: "Коллекции", description: "Официальный каталог Cattelan Italia.", href: cattelanWebsite + "/products" },
    ],
  };
}
