type BrandImage = { src: string; alt: string };
export type BrandGalleryPhoto = BrandImage & { title: string; caption: string };
type BrandResource = { title: string; description: string; href: string; image?: BrandImage };
type BrandArticleSection = { title: string; text: string; links?: { label: string; href: string }[] };

export type PublicBrandProfile = {
  officialUrl: string;
  manufacturer: string;
  origin: [country: string, established: string];
  intro: string;
  hero: BrandImage & { caption: string };
  featuredSourceIds: string[];
  catalogIntro?: string;
  metadata?: { title: string; description: string };
  aboutHeadline: string;
  aboutText: string;
  factsSource?: string;
  aboutSections?: BrandArticleSection[];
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
  return profiles[slug];
}
