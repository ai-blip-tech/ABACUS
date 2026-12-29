import { isLightingBrand, loadLightingBrand } from "./lighting-source";
import { lightingDesigners, lightingDesignerProfile, lightingCredits } from "./lighting-designers";
import { ceramicDesigners, ceramicDesignerProfile, ceramicProductDesigner, isCeramicBrand } from "./ceramic-brands";
import { loadCeramicBrandCatalog } from "./public-ceramic-catalog";
import ginoCarollo from "@/assets/brands/naturedesign/designers/gino-carollo.webp";
import carlosSalvador from "@/assets/brands/united-alabaster/designers/carlos-salvador.webp";
import byblascoTeam from "@/assets/brands/united-alabaster/designers/byblasco-team.webp";
import francoMarabelli from "@/assets/brands/laudarte/designers/franco-marabelli.webp";
import olgaPodolskaya from "@/assets/brands/laudarte/designers/olga-podolskaya.webp";
import giovanniMalerba from "@/assets/brands/laudarte/designers/giovanni-maria-malerba-di-busca.webp";
import mingottiGiordano from "@/assets/brands/laudarte/designers/mingotti-e-giordano-architetti.webp";
import { wendelboDesignerCards } from "./wendelbo";
import { giovannettiDesignerCards, giovannettiDesignerProfile, giovannettiSlug } from "./giovannetti";
import type { BrandGalleryPhoto } from "./public-brand-profiles";
import { caliaItaliaDesignerCards, caliaItaliaDesignerProfile } from "./calia-italia-designers";
import { caliaItaliaSlug } from "./calia-italia";
import { caliaItaliaProduct, loadCaliaItaliaCatalog } from "./calia-italia-source";
import { loadFurnitureCatalog, type FurnitureCatalogProduct } from "./furniture-catalog.ts";
import { lumenCatalogEnabled, collectionProductName } from "./lumen-center-catalog.ts";
import { lumenDesignerCards, lumenDesignerForProduct, lumenDesignerProfile, type DesignerCardData } from "./lumen-center-designers.ts";
import { lumenProductsByDesigner } from "./lumen-center-source.ts";
import { unitedAlabasterHasDesignWorks } from "./united-alabaster-source.ts";
import { publicBrandSlug, publicProductHref } from "./public-catalog.ts";
import { naturedesignCatalogEnabled, naturedesignEnabled, naturedesignWebsite } from "./naturedesign.ts";
import { cattelanName, cattelanSlug } from "./cattelan-italia";
import { loadCattelanCatalog } from "./cattelan-italia-source";
import { cattelanDesigner, cattelanDesignerAt, cattelanDesignerCredits, cattelanDesignerProfile, cattelanDesigners } from "./cattelan-italia-designers";

export type PublicDesignerCard = Omit<DesignerCardData, "image" | "originalName">
  & Partial<Pick<DesignerCardData, "originalName">>
  & { searchAliases?: readonly string[]; image?: DesignerCardData["image"] & { monochrome?: boolean } };
export type PublicDesignerProfile = PublicDesignerCard & {
  bio: string;
  previewOnly?: boolean;
  factories: readonly { name: string; source: string; backlinkLabel?: string }[];
  editorialWorks?: { title: string; photos: BrandGalleryPhoto[] };
  more?: { label: string; href: string };
};

const laudarteFactory = { name: "Laudarte", source: "https://www.laudarteitalia.com/downloads/" };
const memoryUrl = "https://www.laudarteitalia.com/en/product/memory";
const rasmussenHref = "/catalog/brands/lumen-center/designers/brian-rasmussen";
const additionalFactories = new Map([[rasmussenHref, [{ ...laudarteFactory, source: `${memoryUrl}/` }]]]);
const naturedesignFactory = { name: "Naturedesign", source: `${naturedesignWebsite}/catalogues` };
const carolloSlug = "gino-carollo";
const carolloHref = `/catalog/brands/naturedesign/designers/${carolloSlug}`;
const carolloProfile: PublicDesignerProfile = {
  name: "Джино Каролло",
  originalName: "Gino Carollo",
  role: "Предметный дизайнер",
  bio: "Джино Каролло работает в предметном дизайне с 1990 года. В 1999 году он открыл собственную студию, где занимается мебелью, интерьерами и выставочными пространствами. Для Naturedesign он разработал, в частности, стол Clover и концепцию модульной коллекции Convivium. В этих работах хорошо виден его подход: округлый силуэт задаёт характер предмета, а материал и пропорции меняют то, как он воспринимается в комнате.",
  brand: naturedesignFactory.name,
  href: carolloHref,
  image: { src: ginoCarollo.src, alt: "Портрет Джино Каролло", caption: "Фото Gino Carollo Studio", monochrome: true },
  factories: [naturedesignFactory],
  more: { label: "Биография студии", href: "https://www.ginocarollo.it/en/studio" },
};

const lucatelloSlug = "andrea-lucatello";
const lucatelloProfile: PublicDesignerProfile = {
  name: "Андреа Лукателло",
  originalName: "Andrea Lucatello",
  role: "Предметный дизайнер",
  bio: "Андреа Лукателло проектирует мебель и предметы интерьера. Дерево остаётся одним из его основных материалов: интерес к нему вырос из семейной традиции. Для Naturedesign он разработал стол X и стеллаж Gemini.",
  brand: naturedesignFactory.name,
  href: `/catalog/brands/naturedesign/designers/${lucatelloSlug}`,
  factories: [naturedesignFactory],
  more: { label: "Сайт студии", href: "https://www.andrealucatello.com/" },
};

const designerByFactoryProductUrl = new Map([
  [memoryUrl, rasmussenHref],
  [`${memoryUrl}-2`, rasmussenHref],
  [`${naturedesignWebsite}/products/tables/clover`, carolloHref],
  [`${naturedesignWebsite}/products/tables/clay-table`, carolloHref],
  [`${naturedesignWebsite}/products/seatings/blossom-armchair`, carolloHref],
  [`${naturedesignWebsite}/products/seatings/blossom-twist`, carolloHref],
  [`${naturedesignWebsite}/products/seatings/blend`, carolloHref],
  [`${naturedesignWebsite}/products/sofas-and-armchairs/convivium`, carolloHref],
  [`${naturedesignWebsite}/products/sideboards/aura`, carolloHref],
  [`${naturedesignWebsite}/products/tables/fontana`, carolloHref],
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

const unitedAlabasterFactory = { name: "United Alabaster", source: "https://www.unitedalabaster.com/en/" };
const unitedAlabasterDesigners = {
  "joan-casanyes": {
    name: "Жоан Казаньес",
    originalName: "Joan Casanyes",
    role: "Предметный дизайнер",
    bio: "Жоан Казаньес обращается к предметам, которые мы привыкли не замечать. В Roller он переосмыслил промышленный стеклянный профиль, а для Copper пригодились старые формы для морских буёв. В обоих случаях алебастр меняет характер знакомой формы.",
    more: { label: "Работа над Copper", href: "https://www.unitedalabaster.com/en/copper/" },
  },
  "carlos-salvador": {
    name: "Карлос Сальвадор",
    originalName: "Carlos Salvador",
    role: "Предметный дизайнер",
    bio: "В 2019 году Карлос Сальвадор представил в Теруэле инсталляцию из трёх бюстов, вырезанных из разных видов алебастра. Камень предоставила United Alabaster, где он проходил практику. В его серии Cadaqués для этой же фабрики алебастр передаёт разные состояния морского света.",
    image: {
      src: carlosSalvador.src,
      alt: "Карлос Сальвадор рядом со своей инсталляцией из алебастра",
      caption: "Карлос Сальвадор на выставке в Теруэле. Фото Diario de Teruel, 12 июня 2019 года.",
      monochrome: true,
    },
    more: {
      label: "Инсталляция в Теруэле в газете Diario de Teruel",
      href: "https://hemeroteca.diariodeteruel.es/viewer.vm?id=345047&view=hemeroteca&lang=es",
    },
  },
  byblasco: {
    name: "Blasco",
    originalName: "ByBlasco",
    role: "Дизайн-студия",
    bio: "Семейная мебельная компания Blasco работает в Испании с 1945 года. Для United Alabaster студия придумала Ypsilon, где несколько труб сходятся в силуэт греческой буквы. В SuperLoft совместная работа двух фабрик дала светильник для рабочих пространств.",
    image: {
      src: byblascoTeam.src,
      alt: "Сотрудники Blasco во дворе фабрики",
      caption: "Команда Blasco, май 1967 года. Фото из архива фабрики.",
      monochrome: true,
    },
    more: { label: "История Blasco", href: "https://byblasco.com/pages/our-history" },
  },
} satisfies Record<string, Pick<PublicDesignerProfile, "name" | "originalName" | "role" | "bio" | "image" | "more">>;

function baseDesignerProfile(brand: string, slug: string): PublicDesignerProfile | undefined {
  if (isLightingBrand(brand)) return lightingDesignerProfile(brand, slug);
  if (isCeramicBrand(brand)) return ceramicDesignerProfile(brand, slug);
  if (brand === caliaItaliaSlug) return caliaItaliaDesignerProfile(slug);
  if (brand === "wendelbo") return wendelboDesignerCards().find(person => person.href.endsWith("/" + slug));
  if (brand === giovannettiSlug) return giovannettiDesignerProfile(slug);
  if (brand === "naturedesign" && slug === carolloSlug && naturedesignEnabled()) return carolloProfile;
  if (brand === "naturedesign" && slug === lucatelloSlug && naturedesignCatalogEnabled()) return lucatelloProfile;
  if (brand === "laudarte" && Object.hasOwn(laudarteDesigners, slug)) {
    return laudarteDesignerProfile(slug);
  }
  if (brand === "united-alabaster" && Object.hasOwn(unitedAlabasterDesigners, slug)) {
    const href = `/catalog/brands/united-alabaster/designers/${slug}`;
    if (unitedAlabasterHasDesignWorks(href)) {
      const profile = unitedAlabasterDesigners[slug as keyof typeof unitedAlabasterDesigners];
      return { ...profile, brand: unitedAlabasterFactory.name, href, factories: [unitedAlabasterFactory] };
    }
  }
  if (brand === "lumen-center" && lumenCatalogEnabled()) {
    const profile = lumenDesignerProfile(slug);
    if (profile) {
      const factories = [{ name: "Lumen Center", source: profile.source }, ...(additionalFactories.get(profile.href) ?? [])];
      return { ...profile, brand: factories.map(factory => factory.name).join(", "), factories };
    }
  }
}

function existingCattelanProfile(href?: string) {
  const route = href?.match(/^\/catalog\/brands\/([^/]+)\/designers\/([^/]+)$/);
  return route ? baseDesignerProfile(route[1], route[2]) : undefined;
}

export function publicDesignerProfile(brand: string, slug: string): PublicDesignerProfile | undefined {
  if (brand === cattelanSlug) {
    const author = cattelanDesigner(slug);
    return author && !existingCattelanProfile(author.existingHref) ? cattelanDesignerProfile(author) : undefined;
  }
  const profile = baseDesignerProfile(brand, slug);
  if (!profile) return;
  const author = cattelanDesignerAt(profile.href);
  return author ? cattelanDesignerProfile(author, profile) : profile;
}

export function cattelanBrandDesigners() {
  return cattelanDesigners().map(author => cattelanDesignerProfile(author, existingCattelanProfile(author.existingHref)))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

export function cattelanProductDesigners(id: string) {
  return cattelanDesignerCredits(id).flatMap(slug => {
    const author = cattelanDesigner(slug);
    return author ? [cattelanDesignerProfile(author, existingCattelanProfile(author.existingHref))] : [];
  });
}

export function publicDesignerCards(): PublicDesignerCard[] {
  const lumenCards = lumenCatalogEnabled() ? lumenDesignerCards() : [];
  const base = [
    ...lightingDesigners,
    ...lumenCards.map(card => {
      const factories = additionalFactories.get(card.href);
      return factories ? { ...card, brand: [card.brand, ...factories.map(factory => factory.name)].join(", ") } : card;
    }),
    ...Object.keys(laudarteDesigners).map(laudarteDesignerProfile),
    ...caliaItaliaDesignerCards(),
    ...giovannettiDesignerCards(),
    ...wendelboDesignerCards(),
    ...Object.values(ceramicDesigners),
    ...(naturedesignEnabled() ? [carolloProfile] : []),
    ...(naturedesignCatalogEnabled() ? [lucatelloProfile] : []),
    ...Object.keys(unitedAlabasterDesigners).flatMap(slug => baseDesignerProfile("united-alabaster", slug) ?? []),
  ];
  const cattelan = cattelanBrandDesigners();
  const combined = new Map(base.map(profile => [profile.href, profile]));
  for (const profile of cattelan) combined.set(profile.href, profile);
  return [...combined.values()];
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
  const cattelanWorks = profile.factories.some(factory => factory.name === cattelanName)
    ? (await loadCattelanCatalog()).filter(product => cattelanDesignerCredits(product.sourceId).includes(slug))
      .map(product => ({ href: publicProductHref(product), name: product.name, image: product.image }))
    : [];
  if (profile.factories.every(factory => factory.name === cattelanName)) return cattelanWorks;
  if (lightingDesigners.some(person => person.href === profile.href)) {
    const lightingWorks = (await loadLightingBrand())
      .filter(product => lightingCredits(product.id).some(credit => credit.href === profile.href))
      .map(product => ({ href: publicProductHref(product), name: product.name, image: product.image }));
    return [...lightingWorks, ...cattelanWorks];
  }
  const brand = publicBrandSlug(profile.brand);
  if (isCeramicBrand(brand)) {
    const products = await loadCeramicBrandCatalog(brand).catch(() => []);
    return products.filter(product => ceramicProductDesigner(product)?.href === profile.href)
      .map(product => ({ href: publicProductHref(product), name: product.name, image: product.image }));
  }
  if (profile.href.startsWith(`/catalog/brands/${caliaItaliaSlug}/designers/`)) {
    const products = await loadCaliaItaliaCatalog();
    return products.filter(product => caliaItaliaProduct(product.sourceId)?.designers.some(credit => credit.slug === slug))
      .map(product => ({ href: publicProductHref(product), name: product.name, image: product.image }));
  }
  const works = profile.factories.some(factory => factory.name === "Lumen Center")
    ? lumenProductsByDesigner(slug).map(product => ({
      href: publicProductHref({ source: "lumen-center", sourceId: product.id }),
      name: collectionProductName(product),
      image: product.image,
    }))
    : [];
  if (profile.factories.every(factory => factory.name === "Lumen Center")) return works;

  const { products } = await loadFurnitureCatalog().catch(() => ({ products: [] }));
  const matching = products
    .filter(product => product.source !== "lumen-center" && publicCatalogDesigner(product)?.href === profile.href)
    .map(product => ({ href: publicProductHref(product), name: product.name, image: product.image }));
  return [...works, ...new Map([...matching, ...cattelanWorks].map(work => [work.href, work])).values()];
}
