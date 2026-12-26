import catalog from "./wendelbo-products.json" with { type: "json" };
import type { PublicBrandProfile } from "./public-brand-profiles";
import type { PublicDesignerProfile } from "./public-designers";

export const wendelboSlug = "wendelbo";
export const wendelboLogo = "/catalog-brand-photos/wendelbo/logo.webp";
export const wendelboWebsite = "https://wendelbo.com";
export const wendelboPriceNotice = "По прайсу с 1 февраля 2027 года";
export const wendelboPreview = () => process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_WENDELBO_PREVIEW === "1";
export const wendelboPublished = () => process.env.NODE_ENV === "production" && process.env.ROOM_DESIGN_WENDELBO_CATALOG_ENABLED === "1";
export const wendelboEnabled = () => wendelboPreview() || wendelboPublished();

export function isWendelboCatalogImage(path: string) {
  return /^\/catalog-brand-photos\/wendelbo\/products\/[a-z0-9-]+\/(?:split-main|main)-[1-3]\.webp$/.test(path);
}

export function wendelboDesignerCards(): PublicDesignerProfile[] {
  if (!wendelboEnabled()) return [];
  return catalog.designers
    .filter(person => catalog.products.some(product => product.designer === person.id))
    .map(person => ({
      name: person.name, originalName: person.original, role: "Дизайнер Wendelbo", bio: person.bio,
      brand: "Wendelbo", href: `/catalog/brands/wendelbo/designers/${person.id}`,
      image: person.image ? { src: person.image, alt: person.name, monochrome: true } : undefined,
      factories: [{ name: "Wendelbo", source: person.url }],
      previewOnly: wendelboPreview(),
    }));
}

export function wendelboProfile(): PublicBrandProfile | undefined {
  if (!wendelboEnabled()) return undefined;
  const featured = ["bower", "boketto", "panorama-lounge"].flatMap(id => {
    const product = catalog.products.find(item => item.id === id);
    return product ? [{ title: product.collection, text: product.description,
      links: [{ label: product.name, href: `/catalog/products/wendelbo/${id}` }] }] : [];
  });
  return {
    displayName: "Wendelbo",
    catalogIntro: "Рублёвые цены рассчитаны по прайсу фабрики, действующему с 1 февраля 2027 года.",
    manufacturer: "Мебельная фабрика",
    listWithoutProducts: true,
    logoInset: true,
    previewOnly: wendelboPreview(),
    officialUrl: wendelboWebsite,
    origin: ["Дания", "С 1955 года"],
    intro: "Wendelbo выросла из датской семейной мастерской мягкой мебели. Сегодня её коллекции объединяют кресла, модульные диваны, столы и предметы для дома и общественных пространств.",
    hero: { src: catalog.brand.hero, alt: "Мебель Wendelbo в интерьере", caption: "Edge V1, Collar и Kin · Wendelbo" },
    featuredSourceIds: ["boketto", "bower", "aero", "ridge", "atli", "ovata", "arc", "panorama-lounge"],
    aboutHeadline: "Три поколения обойщиков",
    aboutText: [
      "В 1955 году датский обойщик Таге Петерсен открыл семейную мастерскую. Его сын Ларс Вендельбо освоил то же ремесло. Работа с натяжением ткани, швами и наполнителями до сих пор определяет характер мягкой мебели фабрики.",
      "С 2007 года Wendelbo развивает собственное производство в Хошимине. Каркасы, чехлы и мягкие элементы собирают по отдельности, поэтому одна серия может включать кресло, несколько размеров дивана и набор секций для планировки.",
      "Фабрика сотрудничает с Йонасом Вагеллем, Norm Architects, Note Design Studio и другими авторами. У каждого свой подход к пропорциям, материалам и тому, как предмет располагается в комнате.",
    ],
    aboutImage: { src: catalog.brand.history, alt: "Историческая фотография обойной мастерской Wendelbo" },
    facts: [{ value: "1955", label: "год основания" }, { value: "Дания", label: "страна основания" }, { value: "Хошимин", label: "производство" }],
    gallery: [{ src: catalog.brand.factory, title: "Производство", alt: "Производственная площадка Wendelbo", caption: "Фото Wendelbo" }],
    aboutSections: [{ title: "Коллекции в Room Design", text: "", entries: featured }],
    designers: wendelboDesignerCards(),
    metadata: { title: "Wendelbo — датская мебель с 1955 года | Room Design", description: "Диваны, кресла и столы Wendelbo. История датской мастерской, дизайнеры и каталог мебели с вариантами отделки и обивки." },
    resourcesTitle: "Официальные материалы",
    resources: [
      { title: "О фабрике Wendelbo", description: "История мастерской и современное производство.", href: wendelboWebsite + "/pages/about" },
      { title: "Каталог Wendelbo", description: "Коллекции и истории создания моделей.", href: wendelboWebsite + "/pages/brand-catalogue" },
      { title: "Дизайнеры", description: "Авторы коллекций Wendelbo.", href: wendelboWebsite + "/pages/designers" },
    ],
  };
}
