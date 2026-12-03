type LumenDesignerProfile = {
  name: string;
  role: string;
  bio: string;
  source: string;
  productIds: readonly string[];
  originalName?: string;
  image?: { src: string; alt: string; caption?: string };
  more?: { label: string; href: string };
};

const site = "https://lumencenteritalia.com/en";
const portraits = "/catalog-brand-photos/lumen-center/designer";

const profiles = {
  "jean-michel-wilmotte": {
    name: "Жан-Мишель Вильмотт",
    originalName: "Jean-Michel Wilmotte",
    role: "Архитектор, градостроитель и дизайнер",
    bio: "Родился в 1948 году в Суассоне, Франция. Окончил парижскую школу Камондо и в 1975 году основал бюро Wilmotte & Associés. Среди работ бюро — оформление залов Рейксмузеума и парижский кампус Station F. В 1983 году Вильмотт спроектировал настольный светильник WASHINGTON для посольства Франции в Вашингтоне.",
    source: `${site}/designer/jean-michel-wilmotte-en/`,
    more: { label: "Биография в Академии изящных искусств", href: "https://www.academiedesbeauxarts.fr/en/node/254" },
    productIds: ["washington", "washington-40-anniversary", "washington-wall"],
  },
  "carlo-forcolini": {
    name: "Карло Форколини",
    originalName: "Carlo Forcolini",
    role: "Промышленный дизайнер",
    bio: "Родился в 1947 году в Комо, Италия. Окончил Академию Брера в Милане, работал с Вико Маджистретти и участвовал в основании марок Alias и Nemo. Для Lumen Center разработал семейство светильников SWAN.",
    source: `${site}/designer/carlo-forcolini-en/`,
    more: { label: "Биография в Ассоциации промышленного дизайна", href: "https://www.adi-design.org/upl/Forcolini%20web.pdf" },
    productIds: ["swan-table", "swan-floor", "swan-wall"],
  },
  "gilles-derain": {
    name: "Жиль Дерен",
    originalName: "Gilles Derain",
    role: "Дизайнер света",
    bio: "Французский дизайнер, родился в 1944 году. Начинал с торговли искусством и антиквариатом, а в 1970-х стал сооснователем и арт-директором Lumen Center. Спроектировал торшер MCP и настенный светильник TORCHÉRE.",
    source: `${site}/designer/gilles-gerain-en/`,
    productIds: ["torchere", "trylon", "mcp", "eagle"],
  },
  "jacques-adnet": {
    name: "Жак Адне",
    originalName: "Jacques Adnet",
    role: "Архитектор и дизайнер",
    bio: "Французский модернист, жил в 1900–1984 годах. Более тридцати лет возглавлял Compagnie des Arts Français, где работали Шарлотта Перриан и Жорж Жув. Lumen Center выпускает его светильники MJA, DIANE и QUADRO.",
    source: `${site}/designer/jacques-adnet-en/`,
    productIds: ["mja", "diane", "quadro"],
  },
  "bernard-brousse": {
    name: "Бернар Брусс",
    originalName: "Bernard Brousse",
    role: "Дизайнер светильников",
    bio: "Родился в 1948 году в Бордо. Пришёл в дизайн после работы в морской отрасли. Создаёт светильники из дерева, металла и керамики. В 2004 году проект Ellipsis получил премию Compasso d’Oro.",
    source: `${site}/designer/bernard-brousse-en/`,
    image: { src: `${portraits}/bernard-brousse.webp`, alt: "Светильник Бернара Брусса", caption: "Работа дизайнера из галереи Lumen Center" },
    productIds: ["blum"],
  },
  "kevin-gray": {
    name: "Кевин Грей",
    originalName: "Kevin Gray",
    role: "Дизайнер интерьеров, мебели и света",
    bio: "Учился в Parsons School of Design в Нью-Йорке и Париже, окончил школу в 1978 году. Открыл студию в Париже, где проектировал интерьеры, мебель и свет. Для Lumen Center создал настольную лампу ORBIT.",
    source: `${site}/designer/kevin-gray-en/`,
    productIds: ["orbit"],
  },
  artoff: {
    name: "Artoff",
    role: "Автор светильника VICTORY",
    bio: "Под именем Artoff фабрика указывает автора торшера VICTORY. Светильник вошёл в коллекцию Lumen Center в 1984 году.",
    source: `${site}/designer/artoff-en/`,
    more: { label: "Хронология Lumen Center", href: `${site}/history/` },
    image: { src: "/catalog-brand-photos/lumen-center/victory/main.webp", alt: "Торшер Lumen Center VICTORY", caption: "Торшер VICTORY, 1984" },
    productIds: ["victory"],
  },
  "alberto-saggia-valerio-sommella": {
    name: "Альберто Саджа и Валерио Соммелла",
    originalName: "Alberto Saggia & Valerio Sommella",
    role: "Дуэт промышленных дизайнеров",
    bio: "Альберто Саджа родился в 1978 году в Новаре, Валерио Соммелла — в 1980 году в Кортоне. Оба окончили Миланский политехнический университет в 2004 году. Для Lumen Center вместе спроектировали торшер GRUS.",
    source: `${site}/designer/alberto-saggia-valerio-sommella-en/`,
    productIds: ["grus"],
  },
  ahlux: {
    name: "AHLUX",
    role: "Дизайн-студия Аугусто Грилло",
    bio: "Студию основал Аугусто Грилло, родившийся в 1954 году. Он руководил европейским исследовательским центром Panasonic и начал сотрудничать с Lumen Center во второй половине 1990-х. Среди его работ для фабрики — CHIOCCIOLA, SKYLINES и SEAFLOWER.",
    source: `${site}/designer/ahlux-en/`,
    productIds: ["skylines-s-p", "skylines-suspension", "skylines-wall-ceiling", "seaflower", "luxsi-09", "luxsi-11", "chiocciola-02", "chiocciola-09", "chiocciola-11", "kiron"],
  },
  "amedeo-g-cavalchini": {
    name: "Амедео Дж. Кавалькини",
    originalName: "Amedeo G. Cavalchini",
    role: "Архитектор и светодизайнер",
    bio: "Работает в Милане, много лет сотрудничал с Паоло Риццатто. В 2000 году открыл студию архитектуры и дизайна. Среди его проектов — входная группа театра Teatro della Luna в Ассаго и коллекции ASTOLFO, MORGANA и SIBYLLA для Lumen Center.",
    source: `${site}/designer/amedeo-g-cavalchini-en/`,
    productIds: ["astolfo", "astolfo-ht", "morgana", "sibylla"],
  },
  "francesco-murano": {
    name: "Франческо Мурано",
    originalName: "Francesco Murano",
    role: "Архитектор и светодизайнер",
    bio: "Итальянский архитектор, специализируется на освещении выставок. Проектировал свет для выставок Фриды Кало в Болонье и Эшера в Катании. Для Lumen Center разработал настенный светильник OUTLINE.",
    source: `${site}/designer/francesco-murano-en/`,
    productIds: ["outline"],
  },
  "jamo-associates": {
    name: "Jamo Associates",
    role: "Студия дизайна интерьеров",
    bio: "В 2000 году студию основали дизайнер интерьеров Норито Такахаси и стилист Тинацу Камбаяси. Команда проектирует коммерческие интерьеры, мебель и выставочные пространства. Для Lumen Center разработала светильники PLANETS.",
    source: `${site}/designer/jamo-associates-en/`,
    image: { src: `${portraits}/jamo-associates.webp`, alt: "Портрет из профиля студии Jamo Associates" },
    productIds: ["planets-08", "planets-13"],
  },
  "paolo-cappello": {
    name: "Паоло Каппелло",
    originalName: "Paolo Cappello",
    role: "Промышленный дизайнер",
    bio: "Родился в 1980 году в Вероне, окончил Миланский политехнический университет. Работал в студии Людовики и Роберто Паломба. В 2007 году открыл своё бюро в Вероне. Автор коллекций ZERO и ODILE для Lumen Center.",
    source: `${site}/designer/paolo-cappello-en/`,
    productIds: ["odile-21", "odile-s-m", "zero-s-m-l", "zero-40-50-60-80", "zero-02", "zero-09", "zero-11", "doppio-zero", "zero-wall"],
  },
  villatosca: {
    name: "VillaTosca",
    role: "Дизайн-студия",
    bio: "Команда VillaTosca занимается исследованиями и разработкой концепций продуктов. В 2000 году VillaTosca приобрела Lumen Center Italia. Среди её работ для бренда — коллекции FLAT, TAKÉ и модульная система BRAC, BRICK и DOMINO.",
    source: `${site}/designer/villatosca-en/`,
    image: { src: `${portraits}/villatosca.webp`, alt: "Предметный дизайн VillaTosca", caption: "Работы студии из галереи Lumen Center" },
    more: { label: "История фабрики", href: `${site}/history/` },
    productIds: [
      "sumo-s-m-l", "icelight-20-60", "fullmoon-20-60", "flat", "flat-ring", "flat-saturn", "take-plus-bt", "take-plus-bt-s-p",
      "take-plus-s3-s6", "take-open-air-03-10-11", "take-open-air-21", "ego-l-xl-xxl", "ego-11-12", "concorde", "gilles-s-m-l",
      "brac", "brick-quadro", "brick-retto", "domino", "domino-zero",
    ],
  },
  "brian-rasmussen": {
    name: "Бриан Расмуссен",
    originalName: "Brian Rasmussen",
    role: "Архитектор и дизайнер",
    bio: "Родился в 1973 году в датском Рингстеде. В 2000 году окончил Королевскую академию в Копенгагене, затем открыл студию в Венеции. Для Lumen Center спроектировал подвесные светильники TØB. Для Laudarte он создал Memory: латунное кольцо, под которым на разной высоте подвешены хрустальные капли.",
    source: `${site}/designer/brian-rasmussen-en/`,
    productIds: ["tob-line", "tob-stripes", "tob-twist"],
  },
  "setsu-shinobu-ito": {
    name: "Сэцу и Синобу Ито",
    originalName: "Setsu & Shinobu Ito",
    role: "Дуэт дизайнеров и архитекторов",
    bio: "Японские дизайнеры работают между Миланом и Токио. Их проекты выставлялись в Европе и Японии и отмечены Good Design Award и Compasso d’Oro. Для Lumen Center разработали светильник HINODE.",
    source: `${site}/designer/setsushinobu-ito-en/`,
    productIds: ["hinode"],
  },
  "gabi-peretto": {
    name: "Габи Перетто",
    originalName: "Gabi Peretto",
    role: "Архитектор и дизайнер света",
    bio: "Итальянский дизайнер, начинал в студии Андреа Бранци в Милане и Tamra Studio в Нагое. В 1998 году основал марку светильников Omikron Design Milano. Для Lumen Center спроектировал FRAME и систему I TORNITI.",
    source: `${site}/designer/gabi-peretto-en/`,
    productIds: ["frame", "sake", "eventisette", "lancia", "edera", "opium", "saigon", "bell", "flute", "petit"],
  },
  "lci-lab": {
    name: "LCI.LAB",
    role: "Дизайн-команда Lumen Center",
    bio: "В каталоге Lumen Center команда LCI.LAB указана автором серии TMB. Настольный TMB 02 и напольный TMB 11 посвящены Марселю Бройеру.",
    source: "https://lumencenteritalia.com/wp-content/uploads/2024/02/CATALOGO-GENERALE_2024.pdf#page=87",
    image: { src: "/catalog-brand-photos/lumen-center/tmb-02/main.webp", alt: "Настольный светильник TMB 02", caption: "TMB 02 из серии TMB" },
    productIds: ["tmb-02", "tmb-11"],
  },
  "lumen-center": {
    name: "Lumen Center",
    role: "Фабрика света",
    bio: "Lumen Center начал работу в 1976 году во Франции. Сегодня фабрика выпускает светильники в Санто-Стефано-Тичино, рядом с Миланом. Здесь собраны позиции каталога, для которых фабрика не указала отдельного автора.",
    source: `${site}/history/`,
    image: { src: "/catalog-brands/lumen-center.png", alt: "Логотип Lumen Center" },
    productIds: [],
  },
} satisfies Record<string, LumenDesignerProfile>;

const productDesigners = new Map(Object.entries(profiles).flatMap(([slug, profile]) =>
  profile.productIds.map(id => [id, slug] as const),
));

export function lumenDesignerForProduct(productId: string) {
  return productDesigners.get(productId) ?? "lumen-center";
}

export function lumenDesignerProfile(slug: string) {
  if (!Object.hasOwn(profiles, slug)) return undefined;
  const profile: LumenDesignerProfile = profiles[slug as keyof typeof profiles];
  return {
    ...profile,
    href: `/catalog/brands/lumen-center/designers/${slug}`,
    image: profile.image ?? { src: `${portraits}/${slug}.webp`, alt: profile.name },
  };
}

export function lumenDesignerCards(slugs = Object.keys(profiles)) {
  return slugs.flatMap(slug => {
    if (slug === "lumen-center" || slug === "lci-lab") return [];
    const profile = lumenDesignerProfile(slug);
    if (!profile) return [];
    const { name, originalName, role, image, href } = profile;
    return [{ name, originalName, role, image, href, brand: "Lumen Center" }];
  });
}

export type DesignerCardData = ReturnType<typeof lumenDesignerCards>[number];
