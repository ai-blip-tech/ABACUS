import { lightingBlock } from "./lighting-brands";
import { bmHomeLogo } from "./bm-home";
import { lightingProfiles } from "./lighting-profiles";
import laudarteLogo from "@/assets/brands/laudarte/logo.webp";
import laudarteAstraOval from "@/assets/brands/laudarte/astra-oval.webp";
import laudarteArta from "@/assets/brands/laudarte/arta.webp";
import laudarteArtaDetail from "@/assets/brands/laudarte/arta-detail.webp";
import laudarteMimosa from "@/assets/brands/laudarte/mimosa.webp";
import laudarteUlmus from "@/assets/brands/laudarte/ulmus.webp";
import unitedAlabasterLogo from "@/assets/brands/united-alabaster/logo.webp";
import unitedAlabasterHero from "@/assets/brands/united-alabaster/halo-hero.webp";
import unitedAlabasterDetail from "@/assets/brands/united-alabaster/halo-detail.webp";
import unitedAlabasterWorkshop from "@/assets/brands/united-alabaster/workshop-sarral.webp";
import unitedAlabasterInterior from "@/assets/brands/united-alabaster/halo-interior.webp";
import naturedesignLogo from "@/assets/brands/naturedesign/logo.webp";
import naturedesignClover from "@/assets/brands/naturedesign/clover.webp";
import naturedesignFontana from "@/assets/brands/naturedesign/fontana.webp";
import { giovannettiLogo, giovannettiProfile, giovannettiSlug } from "./giovannetti";
import { cattelanLogo, cattelanProfile, cattelanSlug } from "./cattelan-italia";
import { wendelboLogo, wendelboProfile, wendelboSlug } from "./wendelbo";
import type { PublicDesignerCard } from "./public-designers";
import { caliaItaliaLogoSrc, caliaItaliaProfile } from "./calia-italia-profile";
import { caliaItaliaCatalogEnabled, caliaItaliaSlug } from "./calia-italia";
import { naturedesignEnabled, naturedesignWebsite } from "./naturedesign";
import { ceramicBrandProfiles } from "./ceramic-brands";
import { publicBrandSlug } from "./public-catalog";
import { saloniLogo, saloniPreview, saloniProfile, saloniPublished, saloniSlug } from "./saloni-brand";
import { unitedAlabasterCatalogEnabled } from "./united-alabaster-catalog";
import unitedAlabasterPanels from "@/assets/brands/united-alabaster/projects/panels.webp";
import unitedAlabasterWavyDesk from "@/assets/brands/united-alabaster/projects/wavy-desk.webp";
import unitedAlabasterSolaris from "@/assets/brands/united-alabaster/projects/solaris.webp";

type BrandImage = { src: string; alt: string; mobileSrc?: string; caption?: string };
export type BrandGalleryPhoto = BrandImage & { title: string; caption?: string };
type BrandResource = { title: string; description: string; href: string; image?: BrandImage & { fit?: "contain" } };
type BrandArticleSection = {
  title: string;
  text: string;
  photos?: BrandGalleryPhoto[];
  compactPhotos?: boolean;
  archivePhoto?: BrandGalleryPhoto;
  links?: { label: string; href: string }[];
  products?: { label: string; id: string }[];
  entries?: { title: string; text: string; links: { label: string; href: string }[] }[];
};

export type PublicBrandProfile = {
  displayName?: string;
  listWithoutProducts?: boolean;
  previewOnly?: boolean;
  catalogPending?: boolean;
  tagline?: string;
  designers?: PublicDesignerCard[];
  officialUrl: string;
  manufacturer?: string;
  heading?: string;
  titleInLogo?: boolean;
  logoInset?: boolean;
  origin: [country: string, ...notes: string[]];
  intro: string;
  hero: BrandImage & { caption: string };
  featuredSourceIds: string[];
  catalogIntro?: string;
  emptyCatalogText?: string;
  metadata?: { title: string; description: string };
  aboutHeadline: string;
  aboutText: string | readonly string[];
  aboutEmphasis?: string;
  factsSource?: string;
  aboutSections?: BrandArticleSection[];
  timeline?: { year: string; text: string }[];
  resourcesTitle?: string;
  aboutImage: BrandImage;
  aboutGallery?: BrandGalleryPhoto[];
  facts: { value: string; label: string }[];
  gallery: BrandGalleryPhoto[];
  resources: BrandResource[];
};

const publicBrandLogos: Record<string, string> = {
  ...Object.fromEntries(Object.entries(lightingBlock).map(([key, value]) => [key, value.logo])),
  flos: "/catalog-brand-photos/flos/logo.svg",
  artemide: "/catalog-brand-photos/artemide/logo.svg",
  vibia: "/catalog-brand-photos/vibia/logo.svg",
  "ascale": "/catalog-brand-photos/ceramics/ascale-logo.webp",
  "cifre": "/catalog-brand-photos/ceramics/cifre-logo.webp",
  "geotiles": "/catalog-brand-photos/ceramics/geotiles-logo.webp",
  "mayolica": "/catalog-brand-photos/ceramics/mayolica-logo.webp",
  "nadis-design": "/catalog-brand-photos/ceramics/nadis-design-logo.webp",
  "nanogress": "/catalog-brand-photos/ceramics/nanogress-logo.webp",
  fuga: "/catalog-brands/fuga.png",
  "leve-home": "/catalog-brands/leve-home.png",
  "norr-mobler": "/catalog-brands/norr-mobler.png",
  "bm-home": bmHomeLogo,
  "seyvaa-paris": "/catalog-brands/seyvaa.svg",
  mobliberica: "/catalog-brands/mobliberica.webp",
  "lumen-center": "/catalog-brands/lumen-center.png",
  laudarte: laudarteLogo.src,
  "united-alabaster": unitedAlabasterLogo.src,
  naturedesign: naturedesignLogo.src,
  [caliaItaliaSlug]: caliaItaliaLogoSrc,
  [saloniSlug]: saloniLogo,
  [giovannettiSlug]: giovannettiLogo,
  [wendelboSlug]: wendelboLogo,
  [cattelanSlug]: cattelanLogo,
};

const fugaAssets = "/catalog-brand-photos/fuga";
const lumenAssets = "/catalog-brand-photos/lumen-center";
const laudarteSite = "https://www.laudarteitalia.com";
const laudarteProjects = `${laudarteSite}/en/bespoke-lighting-solutions/`;
const laudarteHistory = `${laudarteSite}/en/lighting-and-interior-design/`;
const unitedAlabasterSite = "https://www.unitedalabaster.com";
const unitedAlabasterProduction = `${unitedAlabasterSite}/en/how-we-work/`;
const profiles: Record<string, PublicBrandProfile> = {
  ...lightingProfiles,
  "bm-home": {
    displayName: "BM Home",
    logoInset: true,
    metadata: {
      title: "Ковры BM Home из Стамбула | Room Design",
      description: "Каталог ковров BM Home с фотографиями, размерами и ценами. История семейной фабрики из Стамбула и особенности производства.",
    },
    manufacturer: "Ковровая фабрика",
    origin: ["Турция", "Стамбул · с 1976 года"],
    officialUrl: "https://www.bmhome.com.tr/en",
    factsSource: "https://www.bmhome.com.tr/hakkimizda",
    intro: "BM Home — семейная фабрика из Стамбула. Ковры здесь ткут на специальных станках и отделывают вручную. Для индивидуального заказа можно выбрать рисунок, цвет, форму и размер.",
    hero: {
      src: "/catalog-brand-photos/bm-home/editorial/2000000060200.webp",
      alt: "Ковёр BM Home Broadway Taupe с графитовым рисунком в гостиной у камина",
      caption: "Broadway Taupe",
    },
    featuredSourceIds: ["10004", "10057"],
    aboutHeadline: "Семейная мастерская в Стамбуле",
    aboutText: [
      "История BM Home началась в 1976 году, когда семья из Стамбула занялась ткачеством. Опыт работы с нитью и рисунком передавали из поколения в поколение. Со временем мастера стали разрабатывать собственные коллекции ковров.",
      "Сегодня на фабрике сочетают ткачество на специальных станках с ручной отделкой. Один и тот же рисунок можно выполнить в разных оттенках, а размеры и форму ковра подобрать под конкретную комнату.",
      "В коллекции Istanbul фабрика обращается к родному городу. Для интерьеров со сдержанной палитрой у BM Home есть серии Plain и Monochrome, а в коллекции Amorph на первый план выходит свободный контур ковра.",
    ],
    aboutImage: {
      src: "/catalog-brand-photos/bm-home/editorial/2000000043616.webp",
      alt: "Светлый ковёр BM Home Bohemian Silver в спальне",
    },
    facts: [{ value: "1976", label: "начало семейного дела" }, { value: "Стамбул", label: "Турция" }],
    gallery: [],
    resources: [],
  },
  ...ceramicBrandProfiles,
  [caliaItaliaSlug]: caliaItaliaProfile,
  [saloniSlug]: saloniProfile,
  [giovannettiSlug]: giovannettiProfile,
  naturedesign: {
    displayName: "Naturedesign",
    manufacturer: "Мебельная фабрика",
    listWithoutProducts: true,
    officialUrl: naturedesignWebsite,
    origin: ["Италия", "С 1963 года"],
    intro: "Мебель из Череа. Дерево, стекло, мрамор и металл в коллекциях для дома и общественных пространств.",
    hero: { src: naturedesignClover.src, alt: "Обеденный стол Clover в интерьере Naturedesign", caption: "Clover" },
    featuredSourceIds: [],
    metadata: {
      title: "Naturedesign — итальянская мебель из Череа | Room Design",
      description: "Naturedesign — итальянская мебельная фабрика с 1963 года. Стол Fontana из старинной древесины и литого стекла, стол Clover и коллекция Convivium.",
    },
    aboutHeadline: "Naturedesign. Мебель из Череа",
    aboutText: [
      "История Naturedesign начинается в 1963 году в Череа, в итальянской провинции Верона. Три поколения мастеров работали здесь с деревом. Один из самых выразительных примеров этой работы, стол Fontana, соединяет столешницу из старинной древесины Secolare с прозрачным литым стеклом. Основание почти исчезает из виду, и внимание остаётся на рисунке дерева.",
      "С 2021 года художественным направлением Naturedesign руководит Джино Каролло. В коллекции Home дерево соседствует с мрамором, стеклом и металлом, а природные мотивы читаются в силуэтах. Округлые опоры стола Clover напоминают клевер, а диван Convivium задуман как модульная система: её можно собрать для семейной гостиной или пространства, где встречаются люди.",
    ],
    aboutImage: { src: naturedesignFontana.src, alt: "Тёмная деревянная столешница и прозрачное литое стекло основания стола Fontana" },
    facts: [
      { value: "Италия", label: "страна производства" },
      { value: "1963", label: "год основания" },
    ],
    gallery: [],
    resourcesTitle: "Материалы и проекты фабрики",
    resources: [
      {
        title: "Ethereal Light на Salone del Mobile",
        description: "Фоторепортаж с миланской выставки 2026 года о том, как свет раскрывает фактуру дерева, стекла и камня.",
        href: `${naturedesignWebsite}/salone-del-mobile-2026`,
      },
      {
        title: "Шоурум Naturedesign в Милане",
        description: "Открытие нового пространства фабрики на Viale Francesco Crispi во время Fuorisalone 2025.",
        href: "https://breradesignweek.it/2025/en/event/1989/flagship-store-inauguration/",
      },
      {
        title: "Convivium в интерьере",
        description: "Примеры расстановки диванов, кресел и скамей. В одном из интерьеров модульную систему дополняет стол Clover.",
        href: `${naturedesignWebsite}/products/sofas-and-armchairs/convivium`,
      },
      {
        title: "Каталог Naturedesign 2026",
        description: "Интерьеры, размеры и чертежи Clover, Clay, Convivium, Aura и других моделей коллекции.",
        href: "https://naturedesign.com/uploads/Cataloghi/Naturedesign_Collection-2026_04.05.26.pdf?v=1777899462",
      },
      {
        title: "Откуда берётся древесина Secolare",
        description: "Фабрика рассказывает, как использует старинное дерево, восстановленное из архитектурных конструкций.",
        href: "https://naturedesign.com/uploads/Cataloghi/Naturedesign-Origin.pdf?v=1774112449#page=5",
      },
      {
        title: "Образцы отделок Origin",
        description: "Натуральная и чёрная древесина Secolare, оттенки ясеня и американского ореха, металл и покрытия Luxor.",
        href: "https://naturedesign.com/uploads/Cataloghi/Naturedesign-Origin.pdf?v=1774112449#page=91",
      },
    ],
  },
  "united-alabaster": {
    displayName: "United Alabaster",
    manufacturer: "Фабрика света",
    titleInLogo: true,
    listWithoutProducts: true,
    officialUrl: `${unitedAlabasterSite}/en/`,
    origin: ["Испания", "С 1969 года"],
    intro: "Семейная фабрика из Сарраля. Подвесы, бра, настольные и напольные светильники из природного алебастра, а также свет для архитектурных проектов.",
    hero: {
      src: unitedAlabasterHero.src,
      alt: "Два светящихся алебастровых кольца Halo над гостиной",
      caption: "Halo · природный алебастр",
    },
    featuredSourceIds: [],
    metadata: {
      title: "United Alabaster: дизайнерские светильники из алебастра | Room Design",
      description: "United Alabaster — испанская фабрика с 1969 года. Подвесы, бра и дизайнерские светильники из природного алебастра",
    },
    aboutHeadline: "United Alabaster. Свет, который рисует камень",
    aboutText: "United Alabaster работает с алебастром с 1969 года. Семейная фабрика появилась в Саррале, в испанской провинции Таррагона. Камень добывают в собственных карьерах в Арагоне, а в мастерской в Саррале отобранные блоки режут и обрабатывают. В белом алебастре из Хельсы особенно выразительны прожилки: когда светильник включается, становятся видны и тонкие линии, и более плотные участки камня. Форма двух плафонов может быть одинаковой, а рисунок света у каждого будет свой.",
    factsSource: unitedAlabasterProduction,
    aboutImage: {
      src: unitedAlabasterDetail.src,
      alt: "Прожилки алебастра на включённом кольце Halo крупным планом",
    },
    facts: [
      { value: "Испания", label: "страна производства" },
      { value: "1969", label: "год основания" },
      { value: "Сарраль", label: "мастерская фабрики" },
    ],
    aboutSections: [
      {
        title: "Отбор камня и работа с формой",
        text: "Ценность этих светильников начинается с отбора камня. Для длинного подвеса Loft нужен цельный блок, из которого можно вырезать непрерывную линию. В коллекции Copper Жоан Казаньес соединил алебастр с металлическими деталями, для которых заново использовали старые формы, когда-то служившие для изготовления морских буёв. А в московской Villa Kyoto пять колец Halo собрали в одну композицию: над гостиной они выглядят как скульптура, которую можно рассматривать и при дневном свете.",
      },
      {
        title: "Свет для архитектуры",
        text: "Фабрика выпускает подвесы, бра, настольные и напольные светильники, а для архитектурных проектов делает светящиеся панели и композиции на заказ. В барселонских Mandarin Oriental Residences, например, использован специально изготовленный SuperLoft.",
      },
    ],
    gallery: [
      { src: unitedAlabasterDetail.src, alt: "Включённое кольцо Halo с прожилками в камне", title: "Алебастр на свету", caption: "Крупный план кольца Halo из каталога United Alabaster." },
      { src: unitedAlabasterWorkshop.src, alt: "Мастер обрабатывает алебастр ручным инструментом", title: "Мастерская в Саррале", caption: "Обработка камня. Фото из каталога United Alabaster." },
      { src: unitedAlabasterInterior.src, alt: "Алебастровые кольца Halo в интерьере с арками", title: "Halo в интерьере", caption: "Пример композиции из двух колец в каталоге United Alabaster." },
    ],
    resourcesTitle: "Материалы и проекты фабрики",
    resources: [
      ...(unitedAlabasterCatalogEnabled() ? [
        {
          title: "Panels · проект на заказ",
          description: "Светящиеся панели из алебастра для архитектурных проектов.",
          href: `${unitedAlabasterSite}/en/panels/`,
          image: { src: unitedAlabasterPanels.src, alt: "Светящиеся алебастровые панели в жилом интерьере", fit: "contain" as const },
        },
        {
          title: "Wavy Desk · проект на заказ",
          description: "Стойка с подсветкой алебастрового фасада. На сайте фабрики проект называется Weavy Reception Desk.",
          href: `${unitedAlabasterSite}/en/weavy-reception-desk/`,
          image: { src: unitedAlabasterWavyDesk.src, alt: "Стойка Wavy Desk с подсветкой и деревянной столешницей", fit: "contain" as const },
        },
      ] : []),
      { title: "Производство", description: "От отбора камня в карьере до ручной обработки в мастерской.", href: unitedAlabasterProduction },
      { title: "О камне из Хельсы", description: "Руководитель разработок Эктор Хиль рассказывает о прожилках и свойствах алебастра.", href: `${unitedAlabasterSite}/en/united-alabaster-inside-entrevista-hector-gil/` },
      { title: "О работе над Loft", description: "Как цельный блок алебастра становится длинным подвесом.", href: `${unitedAlabasterSite}/loft/` },
      { title: "История Copper", description: "Как фабрика вернула в работу формы для деталей морских буёв.", href: `${unitedAlabasterSite}/en/copper/` },
      { title: "Villa Kyoto", description: "Композиция из пяти колец Halo в частной резиденции в Москве.", href: `${unitedAlabasterSite}/villa-kyoto-moscu-united-alabaster/` },
      { title: "Проект в Барселоне", description: "Алебастр в жилых интерьерах на примере Mandarin Oriental Residences.", href: `${unitedAlabasterSite}/en/luz-arquitectura-proyectos-residenciales-exclusivos/` },
      ...(unitedAlabasterCatalogEnabled() ? [
        {
          title: "Solaris · обзор коллекции",
          description: "Столик со светящейся алебастровой сферой и стеклянной столешницей. Размер и исполнение на фото требуют сверки.",
          href: `${unitedAlabasterSite}/en/solaris/`,
          image: { src: unitedAlabasterSolaris.src, alt: "Столик Solaris со стеклянной столешницей в интерьере", fit: "contain" as const },
        },
      ] : []),
    ],
  },
  laudarte: {
    displayName: "Laudarte",
    officialUrl: `${laudarteSite}/en/`,
    manufacturer: "Фабрика света",
    origin: ["Италия", "С 1992 года"],
    intro: "Итальянские светильники ручной работы из литой бронзы, мрамора и хрусталя. Коллекции Heritage и Masters, свет на заказ для частных и общественных интерьеров.",
    hero: {
      src: laudarteAstraOval.src,
      alt: "Хрустальная люстра Laudarte Astra Oval на чёрном фоне",
      caption: "Astra Oval · хрусталь",
    },
    featuredSourceIds: ["memory", "arta", "lumiere", "rock", "roseaux", "candy", "ulmus", "modulaire"].map(id => `laudarte:${id}`),
    catalogIntro: "Выберите светильник из коллекций Heritage и Masters. Доступные размеры, отделки и технические данные указаны в карточках.",
    metadata: {
      title: "Laudarte: итальянский дизайнерский свет | Room Design",
      description: "Laudarte: итальянские светильники, литая бронза, хрусталь и свет на заказ. История фабрики, коллекции Heritage и Masters и проекты бренда",
    },
    aboutHeadline: "Laudarte: итальянский свет, который меняет характер комнаты",
    aboutText: "В первых светильниках Laudarte легко узнать итальянское барокко XVIII века: спиральные линии, рельеф литого металла и золото, которое по-разному выглядит при дневном и вечернем свете. Миланская семья Фьоруччи, увлечённая модой и дизайном, положила начало этой истории. Сегодня светильники Laudarte по-прежнему делают в Италии.",
    factsSource: laudarteHistory,
    aboutImage: {
      src: laudarteArtaDetail.src,
      alt: "Крупный план мраморного корпуса и позолоченных деталей настольной лампы Laudarte Arta",
    },
    facts: [
      { value: "Италия", label: "страна производства" },
      { value: "Ручная работа", label: "изготовление светильников" },
      { value: "На заказ", label: "свет для частных и общественных интерьеров" },
    ],
    aboutSections: [
      {
        title: "За что здесь платят",
        text: "У настольной Arta мрамор соседствует с позолоченной бронзой, отлитой по выплавляемой модели: так в металле сохраняются мелкие детали рельефа. В Mimosa свет проходит через матовый гравированный хрусталь и становится мягче. У Astra Oval, наоборот, он распадается на блики в каскаде хрустальных подвесок. Здесь цена связана не только с материалами, но и с работой, которая придаёт им форму и определяет, каким будет свет. Для частных интерьеров и общественных пространств фабрика также разрабатывает светильники на заказ.",
        products: [{ label: "Arta", id: "arta" }, { label: "Mimosa", id: "mimosa" }, { label: "Astra Oval", id: "astra-oval" }],
      },
      {
        title: "История одного проекта",
        text: "В вестибюле отеля King George в Афинах, по данным Laudarte, использовали мозаичные лампы Ulmus. Это один из ранних образов фабрики, вдохновлённых барокко. В декоративном свете такого рода важен не только сам предмет: лампа задаёт тон пространству, в которое гость только что вошёл.",
        products: [{ label: "Ulmus", id: "ulmus" }],
        links: [
          { label: "King George в проектах фабрики", href: laudarteProjects },
        ],
      },
    ],
    gallery: [
      { src: laudarteArta.src, alt: "Настольная лампа Laudarte Arta с мраморным корпусом и светлым абажуром", title: "Arta", caption: "Мрамор и позолоченная литая бронза. Фото фабрики." },
      { src: laudarteMimosa.src, alt: "Купол потолочного светильника Laudarte Mimosa с матовым гравированным хрусталём", title: "Mimosa", caption: "Матовый гравированный хрусталь. Фото фабрики." },
      { src: laudarteUlmus.src, alt: "Настольная лампа Laudarte Ulmus с мозаичным основанием на фоне красной драпировки", title: "Ulmus", caption: "Мозаичная лампа в съёмке официального каталога. Фото фабрики." },
    ],
    resourcesTitle: "Каталоги и документы",
    resources: [
      { title: "История и материалы", description: "История Laudarte и материалы, с которыми работает фабрика.", href: laudarteHistory },
      { title: "Heritage", description: "Коллекция света в итальянской декоративной традиции.", href: `${laudarteSite}/en/collection/heritage-collection/` },
      { title: "Masters", description: "Авторские светильники коллекции Masters.", href: `${laudarteSite}/en/collection/masters-collection/` },
      { title: "Каталоги и отделки", description: "Официальные каталоги, образцы отделок и презентации фабрики.", href: `${laudarteSite}/downloads/` },
    ],
  },
  "lumen-center": {
    officialUrl: "https://lumencenteritalia.com/en/",
    manufacturer: "Фабрика света",
    origin: ["Италия", "С 1976 года"],
    intro: "Итальянские светильники для дома и общественных пространств. От настольных моделей Жан-Мишеля Вильмотта до подвесных коллекций Паоло Каппелло.",
    hero: { src: `${lumenAssets}/washington/main.webp`, alt: "Настольный светильник Lumen Center WASHINGTON", caption: "WASHINGTON · Жан-Мишель Вильмотт" },
    featuredSourceIds: ["washington", "mcp", "zero-s-m-l", "swan-table", "brawall-s-m-l", "flat", "odile-s-m", "take-open-air-21", "washington-wall"].map(id => `lumen-center:${id}`),
    catalogIntro: "Выберите тип светильника, затем откройте карточку модели. Размеры, отделки, параметры света и цены зависят от артикула.",
    metadata: {
      title: "Светильники Lumen Center Italia | Room Design",
      description: "Торшеры, бра, настольные, подвесные, потолочные и уличные светильники Lumen Center. Выберите размер и отделку, чтобы узнать цену и оставить заявку.",
    },
    aboutHeadline: "Lumen Center Italia",
    aboutText: "Lumen Center начал работу во Франции под художественным руководством Жиля Дерена. Сегодня фабрика выпускает светильники в Санто-Стефано-Тичино, провинция Милан.",
    timeline: [
      { year: "1976", text: "Фабрика основана во Франции." },
      { year: "1992", text: "Компанию приобрёл предприниматель из Милана." },
      { year: "2025", text: "Фабрика представила настенный WASHINGTON, серию FRAME и систему I Torniti." },
    ],
    factsSource: "https://lumencenteritalia.com/en/history/",
    aboutImage: { src: `${lumenAssets}/brand/history-torchere.webp`, alt: "Настенный светильник TORCHÉRE из истории Lumen Center" },
    facts: [
      { value: "Италия", label: "страна производства" },
      { value: "1976", label: "год основания" },
      { value: "Милан", label: "район, где работает фабрика" },
    ],
    aboutSections: [
      {
        title: "Коллекции Lumen Center",
        text: "При выборе светильника проверьте способ установки, размеры, цветовую температуру и управление. Для моделей со сменной лампой характеристики света зависят от лампы. Если для установки нужны отдельные детали, они указаны в карточке. Для уточнения комплектации и условий нажмите «Заказать».",
        entries: [
          { title: "MCP", text: "Торшер Жиля Дерена 1979 года с непрямым светом. По данным Lumen Center, модель вошла в музейную коллекцию декоративного искусства Монреаля.", links: [
            { label: "Торшер MCP", href: "/catalog/products/lumen-center/mcp" },
          ] },
          { title: "WASHINGTON", text: "Жан-Мишель Вильмотт спроектировал настольную WASHINGTON в 1983 году для французского посольства в Вашингтоне. В 2025 году фабрика представила настенную версию.", links: [
            { label: "WASHINGTON", href: "/catalog/products/lumen-center/washington" },
            { label: "WASHINGTON WALL", href: "/catalog/products/lumen-center/washington-wall" },
          ] },
          { title: "SWAN", text: "Коллекция Карло Форколини включает настольный светильник, настенную модель и торшер. Управление и параметры света различаются.", links: [
            { label: "SWAN TABLE", href: "/catalog/products/lumen-center/swan-table" },
            { label: "SWAN WALL", href: "/catalog/products/lumen-center/swan-wall" },
            { label: "SWAN FLOOR", href: "/catalog/products/lumen-center/swan-floor" },
          ] },
          { title: "ZERO S–M–L", text: "В подвесной серии Паоло Каппелло можно выбрать размер, отделку и исполнение с нужным способом управления. Проверяйте совместимость диммера по артикулу.", links: [
            { label: "Подвесные ZERO S–M–L", href: "/catalog/products/lumen-center/zero-s-m-l" },
          ] },
        ],
      },
      {
        title: "Свет для интерьеров и выставок",
        text: "По данным Lumen Center, фабрика участвовала в оформлении отеля Royal Pines в японской Ураве, освещении зоны японского павильона на Expo 2015 и экспозиции Пинакотеки Амброзиана в Милане.",
      },
    ],
    gallery: [
      { src: `${lumenAssets}/brand/history-mcp.webp`, alt: "Lumen Center MCP в интерьере", title: "MCP", caption: "Торшер по проекту Жиля Дерена." },
      { src: `${lumenAssets}/brand/history-torchere.webp`, alt: "Lumen Center TORCHÉRE в интерьере", title: "TORCHÉRE", caption: "Настенная модель Жиля Дерена." },
      { src: `${lumenAssets}/brand/history-seaflower.webp`, alt: "Торшер Lumen Center SEAFLOWER 09", title: "SEAFLOWER 09", caption: "Модель из коллекции фабрики." },
    ],
    resourcesTitle: "Каталоги и документы",
    resources: [
      { title: "Общий каталог", description: "Коллекции и технические характеристики светильников.", href: "https://lumencenteritalia.com/en/general-catalogue/" },
      { title: "Новинки 2025", description: "FRAME, I Torniti, SWAN и другие модели фабрики.", href: "https://lumencenteritalia.com/en/novelties-2025/" },
    ],
  },
  fuga: {
    officialUrl: "https://fugamobilya.com/ru/",
    manufacturer: "Мебельная фабрика",
    origin: ["Турция", "С 1991 года"],
    intro: "Выразительные формы, природные фактуры и продуманные пропорции. Мебель FUGA для вашего интерьера.",
    hero: {
      src: `${fugaAssets}/moria-brand-hero.webp`,
      alt: "Мраморные журнальные столы FUGA MORIA",
      caption: "MORIA · мрамор",
    },
    featuredSourceIds: ["22052", "25619", "23198", "27189", "25400", "17745", "23279", "17480", "27190"].map(id => `norrmobler:${id}`),
    catalogIntro: "FUGA — мебельная фабрика из Турции, которая выпускает собственные коллекции с 1991 года. В каталоге Room Design представлены её кресла, столы, стулья, тумбы и мебель для спальни. Выберите тип мебели и откройте карточку: у каждого товара свой артикул, по которому можно уточнить размеры, отделку и условия заказа.",
    metadata: {
      title: "Мебель FUGA: каталог турецкой фабрики | Room Design",
      description: "Мебель FUGA в Room Design: кресла, столы, стулья, кровати и тумбы. Сравните размеры и отделку, откройте карточку товара и оставьте заявку на заказ",
    },
    aboutHeadline: "FUGA, мебель из Коджаэли",
    aboutText: "FUGA разрабатывает и производит мебель на собственной фабрике в провинции Коджаэли на северо-западе Турции. В коллекциях есть мягкая мебель и столики для гостиной, обеденные группы, кровати и системы хранения.",
    factsSource: "https://fugamobilya.com/en/company/about-us",
    aboutSections: [
      {
        title: "Как подобрать мебель FUGA для комнаты",
        text: "Для гостиной начните с предмета, который задаёт расстановку: дивана, кресла или ТВ-тумбы. Например, MEST и VOYD в каталоге Room Design — две ТВ-тумбы разной ширины. Для столовой подбирайте стол и стулья вместе: проверьте расстояние между ножками стола и место за спинкой стула для прохода. В спальне сравните высоту прикроватной тумбы с высотой кровати, а перед шкафом оставьте место для открывания дверей.",
        links: [
          { label: "ТВ-тумба MEST", href: "/catalog/products/norrmobler/26096" },
          { label: "ТВ-тумба VOYD", href: "/catalog/products/norrmobler/30032" },
          { label: "Кресло NORDEN", href: "/catalog/products/norrmobler/22052" },
          { label: "Журнальные столы", href: "/catalog/brands/fuga?type=coffee_table#brand-catalog" },
          { label: "Стулья", href: "/catalog/brands/fuga?type=chair#brand-catalog" },
          { label: "Прикроватные тумбы", href: "/catalog/brands/fuga?type=nightstand#brand-catalog" },
          { label: "Смотреть все товары", href: "/catalog/brands/fuga#brand-catalog" },
        ],
      },
      {
        title: "Материалы и варианты исполнения",
        text: "Отделка зависит от модели и артикула. Например, в описании кресла NORDEN указаны кожа и орех, а у журнального стола MORIA MARBLE — столешница из мрамора. На отдельных страницах FUGA есть схемы размеров и инструкции. Используйте их для знакомства с моделью, а размеры и отделку выбранного артикула уточняйте по его карточке или в заявке.",
      },
      {
        title: "Как заказать через Room Design",
        text: "Откройте карточку нужного товара и нажмите «Заказать». Команда Room Design свяжется с вами, чтобы подтвердить цену, наличие и условия заказа. Если нужна другая отделка или размер, укажите это в заявке: возможность зависит от модели.",
      },
    ],
    aboutImage: { src: `${fugaAssets}/freya-brand-about.webp`, alt: "Обеденный стол FUGA FREYA" },
    facts: [
      { value: "Турция", label: "страна производства" },
      { value: "1991", label: "год основания" },
      { value: "10 000+ м²", label: "площадь производства" },
      { value: "200+", label: "сотрудников фабрики" },
      { value: "50+", label: "новых дизайнов в год" },
    ],
    gallery: [
      {
        src: `${fugaAssets}/factory-production.jpg`,
        alt: "Фасад производственного комплекса FUGA",
        title: "Собственная фабрика",
        caption: "Фасад производственного комплекса FUGA.",
      },
      {
        src: `${fugaAssets}/factory-design.jpg`,
        alt: "Обработка деревянной поверхности на производстве FUGA",
        title: "Работа с деревом",
        caption: "Фабрика сама разрабатывает модели, подбирает материалы и выпускает мебель.",
      },
      {
        src: `${fugaAssets}/factory-heritage.jpg`,
        alt: "Вход в здание с вывеской FUGA",
        title: "От коллекций к проектам",
        caption: "Помимо мебели для дома, FUGA работает с гостиничными и общественными интерьерами.",
      },
    ],
    resources: [
      {
        title: "Один день в FUGA",
        description: "Короткий фильм фабрики о её работе.",
        href: "https://www.youtube.com/watch?v=eZzLul2dKls",
        image: { src: `${fugaAssets}/factory-film-poster.jpg`, alt: "Фабрика FUGA в кадре из фильма" },
      },
      {
        title: "Каталоги FUGA",
        description: "Коллекции мебели, отдельный каталог шкафов и подборки сочетаний цветов и материалов.",
        href: "https://fugamobilya.com/ru/discover/catalog",
        image: { src: `${fugaAssets}/factory-catalog-cover.jpg`, alt: "Гостиная из общего каталога FUGA" },
      },
      {
        title: "Adia Aluma Athens, Curio Collection by Hilton",
        description: "Гостиница на 215 номеров в Афинах. По данным FUGA, фабрика отвечала за стационарную и отдельно стоящую мебель, а также за решения по освещению.",
        href: "https://fugamobilya.com/kurumsal/projeler/hilton-adia-aluma-athens",
      },
      {
        title: "История фабрики",
        description: "Как устроено производство и как фабрика разрабатывает новые коллекции.",
        href: "https://fugamobilya.com/ru/company/about-us",
      },
    ],
  },
};

export function publicBrandLogo(slug: string) {
  return publicBrandLogos[slug];
}

export function publicBrandProfile(slug: string): PublicBrandProfile | undefined {
  if (slug === cattelanSlug) return cattelanProfile();
  if (slug === wendelboSlug) return wendelboProfile();
  if (slug === saloniSlug) {
    if (saloniPublished()) return saloniProfile;
    return saloniPreview() ? { ...saloniProfile, previewOnly: true } : undefined;
  }
  if (slug === caliaItaliaSlug && !caliaItaliaCatalogEnabled()) return undefined;
  if (slug === "naturedesign" && !naturedesignEnabled()) return undefined;
  if (slug === "united-alabaster" && process.env.NODE_ENV === "production" && !unitedAlabasterCatalogEnabled()) return undefined;
  return profiles[slug];
}

export function publicBrandDirectory(products: readonly { brand: string; brandId?: string }[]) {
  const brands = new Map<string, string>();
  for (const slug of [...Object.keys(profiles), wendelboSlug]) {
    const profile = publicBrandProfile(slug);
    if (profile?.listWithoutProducts && profile.displayName) brands.set(slug, profile.displayName);
  }
  for (const { brand, brandId } of products) {
    const slug = publicBrandSlug(brand);
    if (brandId !== saloniSlug && slug !== saloniSlug) brands.set(slug, brand);
  }
  return brands;
}
