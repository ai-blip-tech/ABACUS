import type { FurnitureCatalogProduct } from "./furniture-catalog";

export type EditorialCollectionSource = Extract<FurnitureCatalogProduct["source"], "lumen-center" | "laudarte" | "naturedesign">;
type CollectionProductRef = { source: EditorialCollectionSource; sourceId: string };
export type EditorialCollectionSection = {
  id: string;
  heading: string;
  products: readonly CollectionProductRef[];
  supplemental?: true;
};
type CollectionSelection =
  | { featured: readonly CollectionProductRef[]; sections?: never }
  | { featured?: never; sections: readonly EditorialCollectionSection[] };

export type EditorialCatalogCollection = {
  slug: string;
  heading: string;
  title: string;
  description: string;
  intro: string;
  assortment?: string;
  productHeading?: string;
  group: "furniture" | "lighting" | "dining" | "seating" | "storage-bedroom";
  status: "draft" | "preview" | "published";
  kind: "pendant" | "dining_table" | "sofa" | "furniture-overview" | "lighting-overview" | "dining-chair" | "wall";
  sources: readonly EditorialCollectionSource[];
  curated?: true;
  guide: readonly { question: string; answer: string; link?: { href: string; label: string } }[];
  related: readonly string[];
  guideLink?: { href: string; label: string };
} & CollectionSelection;

export const catalogCollectionGroups = [
  { id: "furniture", title: "Мебель" },
  { id: "lighting", title: "Свет" },
  { id: "dining", title: "Столы и стулья" },
  { id: "seating", title: "Диваны и кресла" },
  { id: "storage-bedroom", title: "Хранение и спальня" },
] as const;

export const catalogCollectionOrigin = "https://roomdesign.com.ru";
export const catalogCollectionsHref = "/catalog/collections";
export const collectionPageSize = 12;
export const catalogCollectionHref = (slug: string, page = 1) =>
  `${catalogCollectionsHref}/${slug}${page > 1 ? `?page=${page}` : ""}`;

export function collectionPageNumber(value?: string | string[]) {
  if (value === undefined) return 1;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const page = Number(value);
  return Number.isSafeInteger(page) ? page : null;
}

export const editorialCollectionProductAnchor = (productId: string) => `product-${productId}`;

export function editorialProductCollectionReturn(value: string | undefined, productId: string) {
  const match = value?.match(/^\/catalog\/collections\/([a-z0-9-]+)(?:\?page=([1-9]\d*))?#([^#]+)$/);
  if (!match) return null;
  const [, slug, pageValue, anchor] = match;
  const page = collectionPageNumber(pageValue);
  if (!page || !editorialCatalogCollection(slug, "preview")
    || anchor !== encodeURIComponent(editorialCollectionProductAnchor(productId))) return null;
  return `${catalogCollectionHref(slug, page)}#${anchor}`;
}

export function catalogCollectionSiteMode(host: string | null) {
  const hostname = host?.split(":")[0].toLowerCase();
  if (process.env.ROOM_DESIGN_EDITORIAL_COLLECTIONS_DISABLED === "1"
    || hostname === "roomdesign.norrmobler.ru" || hostname === "roomdesign.normobler.ru") return "disabled";
  return process.env.NODE_ENV === "production" && hostname === "roomdesign.com.ru" ? "public" : "preview";
}

const plurals = new Intl.PluralRules("ru");
export function catalogCollectionModelCount(count: number) {
  const form = plurals.select(count);
  return `${count} ${form === "one" ? "модель" : form === "few" ? "модели" : "моделей"}`;
}

const editorialCatalogCollections: readonly EditorialCatalogCollection[] = [
  {
    slug: "italian-furniture",
    group: "furniture",
    status: "published",
    heading: "Итальянская мебель",
    title: "Итальянская мебель | Room Design",
    description: "Итальянская мебель Naturedesign для гостиной, спальни и хранения. Сравните габариты и материалы, примерьте модели и уточните условия заказа.",
    intro: "Начните с комнаты и предмета, который задаёт расстановку: дивана, кровати или стеллажа. В обзоре собраны модели Naturedesign для гостиной, спальни и хранения. Обеденные группы можно сравнить в отдельных подборках.",
    kind: "furniture-overview",
    sources: ["naturedesign"],
    curated: true,
    sections: [
      { id: "living-room", heading: "Гостиная", products: [
        { source: "naturedesign", sourceId: "daku" },
        { source: "naturedesign", sourceId: "pebble-lounge" },
        { source: "naturedesign", sourceId: "lake" },
        { source: "naturedesign", sourceId: "dolmen" },
      ] },
      { id: "bedroom", heading: "Спальня", products: [
        { source: "naturedesign", sourceId: "lily" },
      ] },
      { id: "storage", heading: "Хранение и ТВ-зона", products: [
        { source: "naturedesign", sourceId: "stem" },
        { source: "naturedesign", sourceId: "line-box" },
      ] },
    ],
    guide: [
      { question: "С чего начать в гостиной?", answer: "Отметьте место дивана и проверьте проход вокруг него. Подберите столик по высоте сиденья, а буфет — по глубине с учётом открывания дверец." },
      { question: "Что измерить для спальни и хранения?", answer: "У кровати сравните размер спального места с общим габаритом каркаса. Для стеллажа проверьте высоту помещения и способ крепления, указанный для выбранной схемы.",
        link: { href: "/catalog/products/naturedesign/lily", label: "Размеры кровати Lily" } },
      { question: "Как узнать цену и срок?", answer: "Выберите исполнение в карточке и нажмите «Заказать». Команда Room Design уточнит цену, доступность, срок и доставку в ваш город." },
    ],
    related: ["modern-premium-sofas", "italian-dining-tables", "italian-dining-chairs"],
  },
  {
    slug: "italian-designer-lighting",
    group: "lighting",
    status: "published",
    heading: "Итальянский дизайнерский свет",
    title: "Итальянский дизайнерский свет | Room Design",
    description: "Свет Lumen Center и Laudarte для дома. Сравните подвесы, бра, потолочные, настольные и напольные светильники по монтажу и назначению.",
    intro: "Свет в комнате меняется от сценария к сценарию: один светильник освещает стол, другой помогает читать или подсвечивает стену. Сравните пять типов светильников Lumen Center и Laudarte и примерьте подходящую модель в интерьере.",
    kind: "lighting-overview",
    sources: ["lumen-center", "laudarte"],
    curated: true,
    featured: [
      { source: "laudarte", sourceId: "memory" },
      { source: "lumen-center", sourceId: "zero-40-50-60-80" },
      { source: "lumen-center", sourceId: "swan-wall" },
      { source: "lumen-center", sourceId: "astolfo" },
      { source: "lumen-center", sourceId: "washington" },
      { source: "laudarte", sourceId: "candy" },
    ],
    guide: [
      { question: "Что выбрать для общего света?", answer: "Для низкого потолка сначала проверьте высоту накладного светильника. Для подвеса над столом сравните диаметр и высоту крепления с размером столешницы." },
      { question: "Как добавить свет для чтения?", answer: "Сверьте расположение розетки, выключателя и кресла. Сравните торшер Astolfo с настольным Washington и проверьте в карточке, как управляется выбранная версия.",
        link: { href: "/catalog/products/lumen-center/astolfo", label: "Торшер Astolfo" } },
      { question: "Как совместить несколько источников света?", answer: "Распределите общий и локальный свет по разным зонам. Перед заказом проверьте цветовую температуру, тип лампы и совместимость диммера для каждого исполнения." },
    ],
    related: ["italian-pendant-lights", "italian-wall-lights"],
    guideLink: { href: "/templates/light-scenarios", label: "Сценарии освещения" },
  },
  {
    slug: "italian-pendant-lights",
    group: "lighting",
    status: "published",
    heading: "Итальянские подвесные светильники",
    title: "Итальянские подвесные светильники | Room Design",
    description: "Подвесные светильники Lumen Center и Laudarte. Сравните форму, размеры и тип света, откройте карточку или примерьте модель в своём интерьере.",
    intro: "Один подвес собирает свет над столом, другой становится главным предметом в комнате. В этой подборке мы собрали итальянские светильники Lumen Center и Laudarte: от графичных композиций до моделей, в которых свет играет на стекле и металле.",
    kind: "pendant",
    sources: ["lumen-center", "laudarte"],
    featured: [
      { source: "lumen-center", sourceId: "planets-08" },
      { source: "lumen-center", sourceId: "skylines-suspension" },
      { source: "laudarte", sourceId: "memory" },
      { source: "laudarte", sourceId: "lumiere" },
      { source: "laudarte", sourceId: "modulaire" },
    ],
    guide: [
      { question: "Что повесить над обеденным столом?", answer: "Сравните ширину или диаметр светильника со столешницей. Для длинного стола проверьте длину корпуса, а для высокого потолка — допустимую высоту подвеса выбранной версии." },
      { question: "Когда выбрать люстру?", answer: "Для выразительной композиции с несколькими лампами посмотрите Lumière. Если нужен более сдержанный силуэт, сравните его с одиночным подвесом или линейной моделью.",
        link: { href: "/catalog/products/laudarte/lumiere", label: "Люстра Lumière" } },
      { question: "Чем отличаются хрусталь и муранское стекло?", answer: "У Memory хрустальные капли подвешены на разной высоте. У Crux цветы и подвески сделаны из муранского стекла. Откройте интерьерные фото обеих моделей, чтобы сравнить, как они смотрятся при включённом свете.",
        link: { href: "/catalog/products/laudarte/crux", label: "Crux из муранского стекла" } },
    ],
    related: ["italian-dining-tables", "italian-designer-lighting"],
    guideLink: { href: "/templates/light-scenarios", label: "Сценарии освещения" },
  },
  {
    slug: "italian-dining-tables",
    group: "dining",
    status: "published",
    heading: "Итальянские обеденные столы",
    title: "Итальянские обеденные столы: подборка моделей | Room Design",
    description: "Итальянские обеденные столы Naturedesign. Сравните форму, размеры, материалы столешницы и основания и примерьте выбранный стол в комнате.",
    intro: "У обеденного стола силуэт основания заметен не меньше, чем столешница. У Fontana массив дерева опирается на литое стекло; у Sail тонкие опоры напоминают раскрытые паруса. Сравните эти и другие итальянские столы по форме и материалам и посмотрите, как меняется с ними обеденная зона.",
    assortment: "Подборка собрана из коллекций Naturedesign.",
    kind: "dining_table",
    sources: ["naturedesign"],
    featured: [
      { source: "naturedesign", sourceId: "clover" },
      { source: "naturedesign", sourceId: "fontana" },
      { source: "naturedesign", sourceId: "sail" },
      { source: "naturedesign", sourceId: "monolith" },
      { source: "naturedesign", sourceId: "bloom" },
    ],
    guide: [
      { question: "Круглый или продолговатый стол?", answer: "Наметьте контур стола в комнате и оставьте место для отодвинутых стульев. У круглого Clover диаметр 1400 мм, у продолговатых исполнений другие размеры.",
        link: { href: "/catalog/products/naturedesign/clover?variant=1400-sienna", label: "Круглый Clover" } },
      { question: "Как проверить раздвижной стол?", answer: "У Cocoon есть фиксированные и раздвижные исполнения. Выберите раздвижную версию и проверьте, сколько места она займёт в обоих положениях.",
        link: { href: "/catalog/products/naturedesign/cocoon?variant=extendable-ash-1600", label: "Раздвижной Cocoon" } },
      { question: "Как подобрать стулья и материал столешницы?", answer: "Сверьте высоту подлокотников с просветом под столешницей и проверьте, где окажутся опоры. У Fontana столешница из дерева Secolare Natural, а у других моделей материал зависит от исполнения.",
        link: { href: "/catalog/products/naturedesign/fontana", label: "Стол Fontana" } },
    ],
    related: ["italian-pendant-lights", "italian-dining-chairs"],
  },
  {
    slug: "modern-premium-sofas",
    group: "seating",
    status: "published",
    heading: "Современные премиальные диваны",
    title: "Современные премиальные диваны | Room Design",
    description: "Подборка современных диванов для гостиной. Сравните конфигурации и отделки, откройте карточку понравившейся модели и примерьте её в интерьере.",
    intro: "Модульный диван помогает собрать гостиную вокруг разговора, отдыха или вечернего кино. Начните с формы и конфигурации: важно, как диван выглядит не только спереди, но и со стороны прохода. Здесь собраны модели, которые можно рассмотреть отдельно и примерить в своей комнате.",
    assortment: "Подборка собрана из коллекций Naturedesign.",
    productHeading: "Диваны итальянских фабрик",
    kind: "sofa",
    sources: ["naturedesign"],
    featured: [
      { source: "naturedesign", sourceId: "convivium" },
      { source: "naturedesign", sourceId: "dune" },
      { source: "naturedesign", sourceId: "dune-wood" },
      { source: "naturedesign", sourceId: "daku" },
    ],
    guide: [
      { question: "Как подобрать модульную схему?", answer: "У Convivium сравните симметричную схему L208/A с исполнениями, где одна секция удлинена. Сторону удлинения проверяйте по виду спереди.",
        link: { href: "/catalog/products/naturedesign/convivium?variant=l208-b-knotty", label: "Convivium с удлинённой секцией справа" } },
      { question: "Чем отличаются Dune и Dune Wood?", answer: "У Dune Wood основание из дерева. Проверьте ширину двухместной версии и место для прохода. Параметры более крупной композиции уточняются отдельно." },
      { question: "Как выбрать обивку и узнать условия заказа?", answer: "Сравните доступные ткани в карточке конкретного исполнения. Если нужен другой материал или состав, через «Заказать» команда Room Design уточнит цену, доступность и срок." },
    ],
    related: ["italian-dining-tables", "italian-furniture"],
  },
  {
    slug: "italian-dining-chairs",
    group: "dining",
    status: "published",
    heading: "Итальянские стулья для столовой",
    title: "Итальянские стулья для столовой | Room Design",
    description: "Обеденные стулья и кресла Naturedesign. Сравните высоту сиденья и обивку, подберите модели к столу или барной стойке.",
    intro: "Стул для столовой выбирают вместе со столом: важно, как он задвигается и сколько места занимает вокруг. Сравните стулья и обеденные кресла Naturedesign по высоте сиденья и обивке. Модели для барной стойки собраны отдельно.",
    kind: "dining-chair",
    sources: ["naturedesign"],
    curated: true,
    sections: [
      { id: "dining-seats", heading: "Обеденные стулья и кресла", products: [
        { source: "naturedesign", sourceId: "bay" },
        { source: "naturedesign", sourceId: "bay-armchair" },
        { source: "naturedesign", sourceId: "manta" },
        { source: "naturedesign", sourceId: "nest" },
        { source: "naturedesign", sourceId: "pebble" },
        { source: "naturedesign", sourceId: "origin" },
        { source: "naturedesign", sourceId: "twig" },
        { source: "naturedesign", sourceId: "pluma" },
        { source: "naturedesign", sourceId: "trine" },
        { source: "naturedesign", sourceId: "trine-armchair" },
        { source: "naturedesign", sourceId: "blossom-armchair" },
        { source: "naturedesign", sourceId: "blend" },
      ] },
      { id: "bar-seats", heading: "Барные стулья", supplemental: true, products: [
        { source: "naturedesign", sourceId: "bay-stool" },
        { source: "naturedesign", sourceId: "trine-stool" },
      ] },
    ],
    guide: [
      { question: "Как подобрать стулья к столу?", answer: "Измерьте просвет до столешницы и расстояние между её опорами. Сравните их с высотой сиденья и шириной стула. Для кресла с подлокотниками проверьте, можно ли задвинуть его под стол." },
      { question: "Как сравнить обивку?", answer: "Смотрите материал выбранного исполнения. Например, у Manta есть версия в коже Tuscany Cognac, а у Bay можно сравнить несколько тканей.",
        link: { href: "/catalog/products/naturedesign/manta", label: "Обивка стула Manta" } },
      { question: "Как выбрать стул для барной стойки?", answer: "Сравните высоту сиденья с высотой стойки и оставьте место для ног. Высота сиденья зависит от исполнения: у Trine Stool есть варианты 650 и 750 мм.",
        link: { href: "/catalog/products/naturedesign/trine-stool", label: "Исполнения Trine Stool" } },
    ],
    related: ["italian-dining-tables", "italian-furniture"],
  },
  {
    slug: "italian-wall-lights",
    group: "lighting",
    status: "published",
    heading: "Итальянские бра",
    title: "Итальянские бра | Room Design",
    description: "Настенные светильники Lumen Center и Laudarte для спальни, гостиной и проходных зон. Сравните габариты, вылет от стены и управление.",
    intro: "Бра может освещать страницу у кровати, подчёркивать фактуру стены или давать мягкий вечерний свет. Сравните настенные модели Lumen Center и Laudarte по размерам и способу управления.",
    kind: "wall",
    sources: ["lumen-center", "laudarte"],
    curated: true,
    featured: [
      { source: "lumen-center", sourceId: "eagle" },
      { source: "lumen-center", sourceId: "gilles-s-m-l" },
      { source: "lumen-center", sourceId: "hinode" },
      { source: "lumen-center", sourceId: "sake" },
      { source: "lumen-center", sourceId: "swan-wall" },
      { source: "lumen-center", sourceId: "washington-wall" },
      { source: "laudarte", sourceId: "acrux" },
      { source: "laudarte", sourceId: "albireo" },
      { source: "laudarte", sourceId: "celeste" },
      { source: "laudarte", sourceId: "draconis-ii" },
      { source: "laudarte", sourceId: "era-turnable-bracket" },
      { source: "laudarte", sourceId: "trillum" },
    ],
    guide: [
      { question: "Как выбрать бра для спальни?", answer: "Для чтения важно направить свет на книгу и сохранить доступ к выключателю. Проверьте высоту монтажа из положения сидя и посмотрите, допускает ли выбранное исполнение регулировку." },
      { question: "Что измерить перед монтажом?", answer: "Проверьте глубину корпуса или вылет от стены, особенно рядом с дверью и в проходе. Сверьте место вывода кабеля с монтажной схемой конкретного светильника.",
        link: { href: "/catalog/products/lumen-center/washington-wall", label: "Характеристики Washington Wall" } },
      { question: "Можно ли регулировать яркость?", answer: "У отдельных моделей Lumen Center указано управление TRIAC. Для бра со сменной лампой уточните тип цоколя, совместимость лампы и диммера по документации выбранной версии." },
    ],
    related: ["italian-designer-lighting", "italian-pendant-lights"],
  },
];

type CollectionSiteMode = ReturnType<typeof catalogCollectionSiteMode>;

export function visibleEditorialCollections(mode: CollectionSiteMode) {
  return editorialCatalogCollections.filter(({ status }) =>
    mode !== "disabled" && (status === "published" || mode === "preview" && status === "preview"));
}

export const editorialCatalogCollection = (slug: string, mode: CollectionSiteMode) =>
  visibleEditorialCollections(mode).find(collection => collection.slug === slug);
