import type { FurnitureCatalogProduct } from "./furniture-catalog";

export type EditorialCollectionSource = Extract<FurnitureCatalogProduct["source"], "lumen-center" | "laudarte" | "naturedesign">;
type CollectionProductRef = { source: EditorialCollectionSource; sourceId: string };

export type EditorialCatalogCollection = {
  slug: string;
  heading: string;
  title: string;
  description: string;
  intro: string;
  assortment?: string;
  productHeading?: string;
  group: "lighting" | "dining" | "seating" | "storage-bedroom";
  status: "draft" | "preview" | "published";
  kind: "pendant" | "dining_table" | "sofa";
  sources: readonly EditorialCollectionSource[];
  featured: readonly CollectionProductRef[];
  guide: readonly { question: string; answer: string; link?: { href: string; label: string } }[];
  related: string;
  guideLink?: { href: string; label: string };
};

export const catalogCollectionGroups = [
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
    related: "italian-dining-tables",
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
    related: "italian-pendant-lights",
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
    related: "italian-dining-tables",
  },
];

type CollectionSiteMode = ReturnType<typeof catalogCollectionSiteMode>;

export function visibleEditorialCollections(mode: CollectionSiteMode) {
  return editorialCatalogCollections.filter(({ status }) =>
    mode !== "disabled" && (status === "published" || mode === "preview" && status === "preview"));
}

export const editorialCatalogCollection = (slug: string, mode: CollectionSiteMode) =>
  visibleEditorialCollections(mode).find(collection => collection.slug === slug);
