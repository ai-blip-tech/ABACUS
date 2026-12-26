import { matchesCatalogType, normalizeCatalogTypeText, type CatalogFilterProduct } from "./catalog-filter.ts";
import { publicFurnitureCategories } from "./furniture-catalog-options.ts";

type PublicProduct = CatalogFilterProduct & { _trail?: string; sourceId?: string };

const declaredTypes = new Set<string>(publicFurnitureCategories.map(({ type }) => type));
const remainingTypes = [
  "bar_stool", "bar_table", "nightstand", "tv_stand", "shoe_rack", "coat_rack",
  "wall_storage", "living_system", "shelving", "shelf", "dresser", "sideboard", "cabinet",
  "desk_table", "console", "coffee_table", "dining_table", "armchair", "chair",
  "bench", "daybed", "sofa", "ottoman", "pet_bed", "bed", "screen", "decor",
];
const refinedDecorTypes = ["vase", "painting", "kitchen_accessory"];

function smallTableType(text: string) {
  if (/приставн|\bside[ -]table\b/.test(text)) return "side_table";
  if (/журнальн|\bcoffee[ -]table\b/.test(text)) return "coffee_table";
}

export function publicFurnitureType(product: PublicProduct): string {
  const matches = (type: string) => matchesCatalogType(product, type, product._trail || "");
  const declared = product.catalogType;
  const subtype = normalizeCatalogTypeText(product.subtype);
  const category = normalizeCatalogTypeText(product.category);
  const name = normalizeCatalogTypeText(product.name);

  if (declared === "light" || declared === "rug") return declared;
  if (matches("mirror")) return "mirror";
  if (matches("rug")) return "rug";

  if (declared === "coffee_table" || !declared && /стол/.test(subtype + " " + category)) {
    // The supplier's explicit product type takes precedence over a word in the model name.
    const table = smallTableType(subtype) || smallTableType(category);
    if (table) return table;
    if (matches("bar_table")) return "bar_table";
    if (declared === "coffee_table") return smallTableType(name) || declared;
  }

  if ((declared === "chair" || !declared) && matches("bar_stool")) return "bar_stool";
  if (declared && declared !== "decor" && declaredTypes.has(declared)) return declared;
  if (matches("light")) return "light";

  const decorativeBowl = /^декоративн[а-я]* чаш/.test(subtype);
  const refinedDecor = refinedDecorTypes.find(type => !(type === "kitchen_accessory" && decorativeBowl) && matches(type));
  if (refinedDecor) return refinedDecor;
  if (declared === "decor") return declared;

  if (/модул[а-я]* диван/.test(category) && matches("sofa")) return "sofa";
  if (/^комод/.test(subtype) && matches("dresser")) return "dresser";
  if (matches("daybed")) return "daybed";
  if (matches("side_table")) return "side_table";
  return remainingTypes.find(matches) ?? "other";
}

const publicVariants: Record<string, readonly (readonly [string, RegExp])[]> = {
  sofa: [["Прямые", /^прям/], ["Угловые", /^углов/], ["Модульные", /^(модул|кушетк)/],
    ["П-образные", /^п-образ/], ["С высокой спинкой", /высок[а-я]* спинк/]],
  armchair: [["Классические", /классическ/], ["Для отдыха", /для отдыха/], ["Дизайнерские", /дизайнерск/],
    ["Реклайнеры", /реклайнер/], ["Кресла-кровати", /кресл[а-я]*[- ]кроват/], ["С пуфом", /и пуф/]],
  chair: [["Интерьерные", /интерьерн/], ["Вращающиеся", /крутящ|вращающ/], ["Для отдыха", /для отдыха/],
    ["Обеденные", /обеденн/], ["Табуреты", /табурет/]],
  desk_table: [["Письменные", /письменн/], ["Туалетные", /туалетн/]],
  bed: [["Двуспальные", /двуспальн/], ["Односпальные", /односпальн/]],
  rug: [["Современные", /современн/], ["Детские", /детск/], ["Классические", /классическ/], ["Шкуры", /шкур/]],
  light: [["Настенно-потолочные светильники", /настенн[а-я]*[- ]потолочн/], ["Подвесные светильники", /подвесн|люстр/],
    ["Настольные светильники", /настольн/], ["Настенные светильники", /настенн|(?:^|\s)бра(?:\s|$)/],
    ["Потолочные светильники", /потолочн/], ["Точечные светильники", /точечн/], ["Торшеры", /торшер/],
    ["Переносные светильники", /переносн/], ["Уличные светильники", /уличн/], ["Комплектующие", /комплектующ/]],
  decor: [["Подушки", /подуш/], ["Декоративные чаши", /декоративн[а-я]* чаш/], ["Подсвечники", /подсвечник/], ["Статуэтки и скульптуры", /статуэт|скульптур/],
    ["Кашпо", /кашпо/], ["Чехлы", /чехл/], ["Ручки", /ручк/], ["Подиумы", /подиум/], ["Подставки для монитора", /подставк[а-я]* для монитор/]],
  cabinet: [["Настенные", /настенн/], ["Напольные", /напольн/]],
  tv_stand: [["Подвесные", /подвесн/]],
  shelf: [["Прямые", /прям/], ["Фигурные", /фигурн/], ["Угловые", /углов/]],
  vase: [["Настольные", /настольн/], ["Напольные", /напольн/]],
  kitchen_accessory: [["Подносы", /поднос/], ["Чаши", /чаш[аи]|миска/], ["Чашки", /чашк/],
    ["Столовые приборы", /столов[а-я]* прибор/], ["Тарелки", /тарелк/],
    ["Чайники", /чайник/], ["Сервировочные тележки", /сервировочн[а-я]* тележ/], ["Банки", /банки/]],
};

export function publicFurnitureSubtype(product: PublicProduct, type: string): string {
  if (type === "mirror") {
    const mounting = normalizeCatalogTypeText(`${product.subtype} ${product.category} ${product.name} ${product.sourceId ?? ""}`);
    if (/напольн|floor[ -]mirror/.test(mounting) || product.source === "101-copenhagen" && product.sourceId === "kubis-mirror") return "Напольные";
    if (/настенн|wall[ -]mirror/.test(mounting)) return "Настенные";
    return "";
  }
  const subtype = normalizeCatalogTypeText(product.subtype);
  const options = publicVariants[type];
  return options?.find(([, match]) => match.test(subtype))?.[0] ?? "";
}
