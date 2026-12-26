export type CatalogFilterProduct = {
  source?: string;
  name: string;
  category: string;
  subtype: string;
  catalogType?: string;
};

export const normalizeCatalogTypeText = (value = "") => value
  .toLocaleLowerCase("ru-RU")
  .replace(/ё/g, "е")
  .replace(/\s+/g, " ")
  .trim();

const belongsToTableCategory = (categoryText: string) => /(?:^|[\s/])стол(?:ы|ов)?(?:$|[\s/])/.test(categoryText);

// Broad supplier categories can still have a more precise type in the subtype or product title.
const specificTypes: Record<string, RegExp> = {
  bar_stool: /(?:полу)?барн[а-я]*\s+стул|стул\s+(?:полу)?барн|bar[ -]stool/,
  bar_table: /барн[а-я]*\s+стол(?!б)|стол\s+барн|bar[ -]table/,
  bench: /скам[еьяи]|банкетк|\bbench\b/,
  coat_rack: /вешалк|coat[ -](?:rack|stand|hanger)/,
  daybed: /кушетк|day[ -]?bed/,
  kitchen_accessory: /(?:аксессуар[а-я]* для кухни|посуд[а-я]*|поднос[а-я]*|(?:столов[а-я]* )?прибор[ыа]|сервировочн[а-я]*\s+тележ|тележк[а-я]*\s+сервировочн|(?:^|\s)банки\s|(?:миска|чаша|чаши|тарелка|тарелки|чайник|чашки)|tableware)/,
  living_system: /модульн[а-я]*\s+систем/,
  painting: /картин[а-я]*|панно|wall[ -]art|\bpainting\b/,
  pet_bed: /лежанк|pet[ -]bed/,
  screen: /ширм|room[ -]divider/,
  side_table: /приставн|side[ -]table/,
  sideboard: /сервант|буфет|sideboard/,
  vase: /(?:^|[^а-я])ваз[а-я]*|\bvase\b/,
  wall_storage: /настенн[а-я]*\s+секци|wall[ -]storage/,
};

export const matchesCatalogType = (product: CatalogFilterProduct, type: string, categoryTrail: string) => {
  if (type === "technical_light") return product.source === "gomoon";
  if (product.source === "gomoon") return false;
  if (product.catalogType === type) return true;
  if (type === "mirror") {
    const classification = normalizeCatalogTypeText(`${product.subtype} ${product.category}`);
    return /зеркал|\bmirror\b/.test(classification) || /^(?:зеркал|mirror\b)/.test(normalizeCatalogTypeText(product.name));
  }
  const specificType = specificTypes[type];
  if (specificType instanceof RegExp) {
    return specificType.test(normalizeCatalogTypeText(`${product.subtype} ${product.category} ${product.name}`));
  }
  if (product.source === "saloni" && product.catalogType) {
    const productType = product.catalogType;
    return type === productType
      || (type === "table" && ["dining_table", "coffee_table", "desk_table"].includes(productType))
      || (type === "cabinet" && productType === "sideboard")
      || (type === "decor" && productType === "painting");
  }
  if ((product.source === "wendelbo" || product.source === "naturedesign" || product.source === "calia-italia" || product.source === "101-copenhagen") && product.catalogType) {
    return type === product.catalogType || (type === "table"
      && ["dining_table", "coffee_table", "desk_table"].includes(product.catalogType));
  }
  const text = normalizeCatalogTypeText(`${product.name} ${product.subtype} ${product.category} ${categoryTrail}`);
  const categoryText = normalizeCatalogTypeText(`${product.category} ${categoryTrail}`);
  if(type==='porcelain')return /керамогранит|керамическ.{0,10}плит|плитка|мозаика/.test(text);
  if(type==='sanitary')return /(?:^|[^а-я])(унитаз|раковин|умывальник|смесител|биде|ванн[аыу]|душев|санфаянс|сантехник)/.test(text);
  if (type === "sofa") return /диван|модул|кушет/.test(text);
  if (type === "armchair") return /кресл/.test(text);
  if (type === "chair") return /стул/.test(text) && !(product.source === "naturedesign" && /барн.{0,12}стул/.test(text));
  if (type === "ottoman") return /пуф|банкетк|оттоманк/.test(text);
  if (type === "dining_table") return /обеденн/.test(text);
  if (type === "coffee_table") return belongsToTableCategory(categoryText) && /журнальн|приставн/.test(text);
  if (type === "desk_table") return /письменн|туалетн/.test(text);
  if (type === "console") return /консол/.test(text);
  if (type === "table") return /стол/.test(text) && !/стул|консол/.test(text);
  if (type === "bed") return /кроват/.test(text) && !/прикроват/.test(text);
  if (type === "nightstand") return /прикроватн.{0,30}(?:тумб|стол)|(?:тумб|стол).{0,30}прикроватн/.test(text);
  if (type === "dresser") return /комод/.test(text);
  if (type === "cabinet") return /шкаф|гардероб|буфет|витрин/.test(text);
  if (type === "shelving") return /стеллаж/.test(categoryText) || /стеллаж|этажерк/.test(text);
  if (type === "shelf") return /полк/.test(categoryText) || /полк/.test(text);
  if (type === "shoe_rack") return /обувниц|галошниц/.test(text);
  if (type === "tv_stand") return /(?:тв|tv|телевиз)[\s-]*(?:тумб|стойк)|тумб[^/]{0,45}(?:тв|tv|телевиз)/.test(text);
  if (type === "rug") return /ковер|ковры|шкура/.test(categoryText);
  if (type === "light") return product.category === "Освещение" || /свет|люстр|торшер|ламп/.test(text);
  if (type === "decor") return /декор|зеркал|аксессуар(?:ы)? для дома|статуэт|ваз|подуш/.test(categoryText);
  return false;
};
