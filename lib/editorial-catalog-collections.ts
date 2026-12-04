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
  kind: "pendant" | "dining_table" | "sofa";
  sources: readonly EditorialCollectionSource[];
  featured: readonly CollectionProductRef[];
  guide: readonly string[];
  related: string;
  guideLink?: { href: string; label: string };
};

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
  if (hostname === "roomdesign.norrmobler.ru" || hostname === "roomdesign.normobler.ru") return "disabled";
  return process.env.NODE_ENV === "production" && hostname === "roomdesign.com.ru" ? "public" : "preview";
}

export const editorialCatalogCollections: readonly EditorialCatalogCollection[] = [
  {
    slug: "italian-pendant-lights",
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
      "Над столом сравните ширину или диаметр светильника с шириной столешницы. Для высокого потолка заранее проверьте высоту подвеса в выбранном исполнении.",
      "Одиночный подвес подойдёт для локального света. Если нужна композиция или акцент в комнате, посмотрите, как модель выглядит с разных сторон. Направление света и тип ламп уточняйте по конкретной версии.",
    ],
    related: "italian-dining-tables",
    guideLink: { href: "/templates/light-scenarios", label: "Сценарии освещения" },
  },
  {
    slug: "italian-dining-tables",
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
      "Начните с формы и габаритов нужного исполнения. Наметьте контур стола в комнате и учтите место для отодвинутых стульев и прохода вокруг них.",
      "Сравните материалы столешницы и основания. Расположение опор влияет на посадку, особенно у торцов. Другие размеры и отделки можно посмотреть в карточке модели.",
    ],
    related: "italian-pendant-lights",
  },
  {
    slug: "modern-premium-sofas",
    heading: "Современные премиальные диваны",
    title: "Современные премиальные диваны | Room Design",
    description: "Подборка современных диванов для гостиной. Сравните конфигурации и отделки, откройте карточку понравившейся модели и примерьте её в интерьере.",
    intro: "Модульный диван помогает собрать гостиную вокруг разговора, отдыха или вечернего кино. Начните с формы и конфигурации: важно, как диван выглядит не только спереди, но и со стороны прохода. Здесь собраны модели, которые можно рассмотреть отдельно и примерить в своей комнате.",
    assortment: "Подборка собрана из коллекций Naturedesign.",
    kind: "sofa",
    sources: ["naturedesign"],
    featured: [
      { source: "naturedesign", sourceId: "convivium" },
      { source: "naturedesign", sourceId: "dune" },
      { source: "naturedesign", sourceId: "dune-wood" },
      { source: "naturedesign", sourceId: "daku" },
    ],
    guide: [
      "Для прямого дивана измерьте стену и глубину посадки. Для угловой или модульной схемы проверьте, в какую сторону выступает секция и сколько места останется для прохода.",
      "У Convivium сверяйте габариты выбранной схемы, а у Dune и Dune Wood — исполнение основания. Обивку и доступные конфигурации можно сравнить в карточках.",
    ],
    related: "italian-dining-tables",
  },
];

export const editorialCatalogCollection = (slug: string) => editorialCatalogCollections.find(collection => collection.slug === slug);
