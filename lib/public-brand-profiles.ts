type BrandImage = { src: string; alt: string };
export type BrandGalleryPhoto = BrandImage & { title: string; caption: string };
type BrandResource = { title: string; description: string; href: string; image?: BrandImage };

export type PublicBrandProfile = {
  officialUrl: string;
  manufacturer: string;
  origin: string;
  headline: string;
  intro: string;
  hero: BrandImage & { caption: string };
  featuredSourceIds: string[];
  aboutHeadline: string;
  aboutText: string;
  aboutImage: BrandImage;
  facts: { value: string; label: string }[];
  gallery: BrandGalleryPhoto[];
  resources: BrandResource[];
};

const publicBrandLogos: Record<string, string> = {
  fuga: "/catalog-brands/fuga.png",
  "leve-home": "/catalog-brands/leve-home.png",
  "norr-mobler": "/catalog-brands/norr-mobler.png",
  "norr-carpets": "/catalog-brands/norr-carpets.png",
  "seyvaa-paris": "/catalog-brands/seyvaa.svg",
  mobliberica: "/catalog-brands/mobliberica.webp",
};

const fugaAssets = "/catalog-brand-photos/fuga";
const profiles: Record<string, PublicBrandProfile> = {
  fuga: {
    officialUrl: "https://fugamobilya.com/ru/",
    manufacturer: "Мебельная фабрика",
    origin: "Турция · с 1991 года",
    headline: "Современная мебель с характером",
    intro: "Выразительные формы, природные фактуры и продуманные пропорции. Мебель FUGA для вашего интерьера.",
    hero: {
      src: `${fugaAssets}/moria-brand-hero.webp`,
      alt: "Мраморные журнальные столы FUGA MORIA",
      caption: "MORIA · мрамор",
    },
    featuredSourceIds: ["22052", "25619", "23198", "27189", "25400", "17745", "23279", "17480", "27190"].map(id => `norrmobler:${id}`),
    aboutHeadline: "Дизайн, который становится частью дома",
    aboutText: "FUGA выпускает мебель с 1991 года. На собственной фабрике в Коджаэли команда разрабатывает и производит коллекции для гостиных, столовых и спален. В ряде линеек можно подобрать материалы или скомпоновать модули под размеры комнаты.",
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
        caption: "Производство FUGA расположено в провинции Коджаэли, на северо-западе Турции.",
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
        description: "Проект на 215 номеров в Афинах. FUGA отвечала за мебель и освещение.",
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
  return profiles[slug];
}
