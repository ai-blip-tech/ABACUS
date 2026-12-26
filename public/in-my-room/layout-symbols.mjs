export function planSymbolMarkup(type) {
  const olive = "#66745f", dark = "#7c8975", light = "#e7ebe4", seam = "#aab3a5", soft = "#f0ede5";
  const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" class="plan-symbol" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">${body}</svg>`;
  const footprint = (shape, extra = "") => svg(`${shape}${extra}`);
  if (["sofa", "sofa-left", "sofa-right"].includes(type)) {
    const left = type === "sofa-left", right = type === "sofa-right";
    const outline = left ? "M1 1H99V60H48V99H1Z" : right ? "M1 1H99V99H52V60H1Z" : "M1 1H99V99H1Z";
    return footprint(`<path d="${outline}" fill="${light}" stroke="${olive}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M3 4H97V24H17V${left || !right ? 98 : 58}H3ZM83 24H97V${right || !left ? 98 : 58}H83Z" fill="${dark}"/>
      <path d="M50 25V${left || right ? 58 : 98}" stroke="${seam}" stroke-width="1.5"/>`);
  }
  if (type === "armchair") return footprint(`<rect x="8" y="6" width="84" height="88" rx="17" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M13 11H87V31H13ZM13 11H29V88H13ZM71 11H87V88H71Z" fill="${dark}"/>`);
  if (type === "chair") return footprint(`<rect x="13" y="8" width="74" height="84" rx="16" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M17 12H83V35H17Z" rx="12" fill="${dark}"/>`);
  if (type === "ottoman") return footprint(`<rect x="9" y="7" width="82" height="86" rx="22" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M50 10V90M12 51H88" stroke="${seam}" stroke-width="2"/>`);
  if (type === "dining-table") return footprint(`<rect x="18" y="22" width="64" height="56" rx="23" fill="${light}" stroke="${olive}" stroke-width="4"/><g fill="${dark}"><rect x="26" y="5" width="16" height="12" rx="4"/><rect x="58" y="5" width="16" height="12" rx="4"/><rect x="26" y="83" width="16" height="12" rx="4"/><rect x="58" y="83" width="16" height="12" rx="4"/></g>`);
  if (type === "coffee-table" || type === "table") return footprint(`<circle cx="50" cy="50" r="40" fill="${light}" stroke="${olive}" stroke-width="4"/><circle cx="50" cy="50" r="11" fill="${dark}"/>`);
  if (type === "rug") return footprint(`<rect x="7" y="12" width="86" height="76" rx="7" fill="${soft}" stroke="#a89c86" stroke-width="3" stroke-dasharray="6 4"/><path d="M12 34H88M12 55H88M12 76H88" stroke="#d3cab9" stroke-width="2"/>`);
  if (type === "bed") return footprint(`<rect x="16" y="5" width="68" height="90" rx="7" fill="${light}" stroke="${olive}" stroke-width="4"/><rect x="22" y="12" width="24" height="22" rx="7" fill="${dark}"/><rect x="54" y="12" width="24" height="22" rx="7" fill="${dark}"/><path d="M19 41H81" stroke="${seam}" stroke-width="2"/>`);
  if (type === "cabinet") return footprint(`<rect x="5" y="27" width="90" height="46" rx="4" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M35 29V71M65 29V71" stroke="${seam}" stroke-width="2"/>`);
  if (type === "plant") return footprint(`<circle cx="50" cy="50" r="40" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M50 50C28 47 27 28 36 21C48 27 53 38 50 50ZM50 50C53 28 72 27 79 36C73 48 62 53 50 50ZM50 50C72 53 73 72 64 79C52 73 47 62 50 50ZM50 50C47 72 28 73 21 64C27 52 38 47 50 50Z" fill="${dark}"/>`);
  const line = `stroke="${olive}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  const panel = (x, y, width, height, rx = 6) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${light}" ${line}/>`;
  const disk = (x, y, radius) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${light}" ${line}/>`;
  const trace = d => `<path d="${d}" fill="none" ${line}/>`;
  switch (type) {
    case "floor-lamp":
      return footprint(panel(35, 68, 30, 24, 9) + trace("M50 68V43") +
        `<path d="M27 43L36 13H64L73 43Z" fill="${light}" ${line}/><path d="M32 36H68" stroke="${seam}" stroke-width="3"/>`);
    case "table-lamp":
      return footprint(disk(50, 53, 31) + disk(50, 53, 22) + `<circle cx="50" cy="53" r="6" fill="${dark}"/>`);
    case "pendant":
      return footprint(disk(50, 48, 30) + trace("M50 8V18M34 51H66M50 34V64M34 34L66 64M66 34L34 64"));
    case "ceiling-light":
      return footprint(disk(50, 50, 33) + disk(50, 50, 23) + trace("M50 39V61M39 50H61"));
    case "sconce":
      return footprint(panel(22, 18, 56, 14, 3) + trace("M31 38H69L77 70Q50 88 23 70ZM50 32V40"));
    case "bar-table":
      return footprint(disk(50, 50, 32) + disk(50, 50, 17) + trace("M50 41V59M41 50H59"));
    case "coat-rack":
      return footprint(disk(50, 68, 16) + trace("M50 68V15M31 29L50 43L69 29M34 14L50 28L66 14"));
    case "side-table":
      return footprint(panel(12, 12, 76, 76, 19) + disk(34, 38, 9) + trace("M58 29H72M58 37H72"));
    case "desk":
      return footprint(panel(5, 18, 90, 58) + panel(62, 22, 28, 48, 3) + trace("M18 30H42M28 42H43"));
    case "console":
      return footprint(panel(5, 29, 90, 42) + trace("M22 33V66M78 33V66"));
    case "dresser":
      return footprint(panel(8, 19, 84, 62) + trace("M12 39H88M12 60H88M42 29H58M42 49H58M42 70H58"));
    case "nightstand":
      return footprint(panel(17, 17, 66, 66, 9) + trace("M22 51H78M41 62H59"));
    case "tv-stand":
      return footprint(panel(5, 28, 90, 52) + panel(21, 16, 58, 17, 3) + trace("M30 44V73M70 44V73"));
    case "shelving":
      return footprint(panel(8, 20, 84, 60, 3) + trace("M36 24V76M64 24V76M12 50H88"));
    case "shoe-rack":
      return footprint(panel(5, 25, 90, 50, 4) + trace("M10 39H90M10 61H90M23 46L31 53M45 46L53 53M67 46L75 53"));
    case "wall-storage":
      return footprint(panel(5, 24, 90, 52, 3) + trace("M12 32H88M25 34V69M50 34V69M75 34V69"));
    case "living-system":
      return footprint(panel(5, 20, 90, 60, 3) + trace("M32 24V76M71 24V76M32 60H71"));
    case "kitchen-accessory":
      return footprint(disk(37, 51, 24) + disk(37, 51, 14) + trace("M76 28V73M68 28V44Q76 52 84 44V28"));
    case "shelf":
      return footprint(panel(7, 33, 86, 34, 3) + trace("M15 43H85"));
    case "stool":
      return footprint(disk(50, 50, 30) + disk(50, 50, 21) + trace("M27 26L16 15M73 26L84 15M27 74L16 85M73 74L84 85"));
    case "bench":
      return footprint(panel(5, 29, 90, 42, 12) + trace("M20 36V64M80 36V64"));
    case "daybed":
      return footprint(panel(6, 18, 88, 64, 13) + panel(12, 25, 20, 50, 9));
    case "pet-bed":
      return footprint(panel(8, 20, 84, 60, 26) + panel(20, 31, 60, 38, 16));
    case "mirror":
      return footprint(disk(50, 50, 36) + trace("M33 60L59 34M46 67L68 45"));
    case "screen":
      return footprint(`<path d="M6 63L27 35L49 62L71 35L94 63" fill="none" ${line}/>` + trace("M6 63V70M94 63V70"));
    case "vase":
      return footprint(`<path d="M38 12H62L60 31Q81 42 81 65Q81 87 50 89Q19 87 19 65Q19 42 40 31Z" fill="${light}" ${line}/>` + trace("M39 20H61M29 69Q50 81 71 69"));
    case "picture":
      return footprint(panel(11, 21, 78, 58, 3) + trace("M24 64L42 44L54 56L65 42L77 64") + disk(66, 35, 5));
    case "decor":
      return footprint(disk(50, 51, 33) + trace("M29 58Q50 34 71 58M40 64Q50 51 60 64"));
  }
  return footprint(`<rect x="8" y="8" width="84" height="84" rx="12" fill="${light}" stroke="${olive}" stroke-width="4"/>`);
}

const catalogShapes = {
  sofa: "sofa", armchair: "armchair", chair: "chair", bar_stool: "stool",
  ottoman: "ottoman", bench: "bench", daybed: "daybed", bed: "bed", pet_bed: "pet-bed",
  dining_table: "dining-table", coffee_table: "coffee-table", side_table: "side-table",
  bar_table: "bar-table", desk_table: "desk", table: "dining-table", coat_rack: "coat-rack",
  console: "console", rug: "rug", cabinet: "cabinet", shoe_rack: "shoe-rack", shelving: "shelving",
  sideboard: "dresser", dresser: "dresser", nightstand: "nightstand", tv_stand: "tv-stand",
  shelf: "shelf", wall_storage: "wall-storage", living_system: "living-system", mirror: "mirror",
  screen: "screen", vase: "vase", decor: "decor", kitchen_accessory: "kitchen-accessory", painting: "picture",
  light: "furniture", technical_light: "furniture",
};

const lightingShapes = [
  ["floor-lamp", /торшер|floor[ -]lamp|piantana/],
  ["table-lamp", /настольн.{0,18}(?:ламп|светильник)|table[ -]lamp/],
  ["pendant", /люстр|подвесн.{0,12}(?:светил|ламп)|(?:светильник|ламп)[а-я]*\s+подвесн|pendant|chandelier/],
  ["ceiling-light", /(?:^|[\s(])потолочн[а-я]*\s+(?:светил|ламп)|(?:светильник|ламп)[а-я]*\s+потолочн|\bceiling[ -](?:light|lamp|fixture)|\bflush[ -]mount/],
  ["sconce", /(?:^|\s)бра(?:\s|$)|настенно[-– ]потолочн|настенн.{0,12}(?:светил|ламп)|wall[ -](?:lamp|light)|sconce/],
];

export function layoutCeilingMounting(shape) {
  if (shape === "pendant") return "suspended";
  if (shape === "ceiling-light") return "direct";
}

const textShapes = [
  ["side-table", /приставн|side[ -]table/],
  ["bar-table", /барн.{0,12}стол|стол.{0,12}барн|bar[ -]table/],
  ["coat-rack", /вешалк|coat[ -](?:rack|stand|hanger)/],
  ["coffee-table", /журнальн|coffee[ -]table/],
  ["vase", /(?:^|\s)ваз[ауыое](?:\s|$)|\bvase\b/],
  ["stool", /барн.{0,12}стул|bar[ -]stool|табурет|\bstool\b/],
  ["armchair", /кресло|armchair|poltrona/],
  ["chair", /стул|\bchair\b|sedia/],
  ["ottoman", /пуф|ottoman|pouf/],
  ["daybed", /кушетк|daybed/],
  ["bench", /скамь|банкетк|\bbench\b/],
  ["pet-bed", /лежанк|pet[ -]bed/],
  ["nightstand", /прикроват|nightstand/],
  ["bed", /кроват|\bbed\b|letto/],
  ["desk", /письменн|туалетн|\bdesk\b/],
  ["console", /консол|\bconsole\b/],
  ["dining-table", /стол|\btable\b|tavol/],
  ["rug", /ков[её]р|rug|carpet/],
  ["tv-stand", /тв[ -]?тумб|tv[ -]stand/],
  ["dresser", /комод|\bdresser\b|sideboard/],
  ["shoe-rack", /обувниц|shoe[ -]rack/],
  ["shelving", /стеллаж|shelving/],
  ["shelf", /полк|\bshelf\b/],
  ["cabinet", /тумб|шкаф|cabinet/],
  ["screen", /ширм|\bscreen\b/],
  ["mirror", /зеркал|mirror/],
  ["picture", /картин|панно|wall[ -]art|painting/],
  ["plant", /растени|\bplant\b/],
];

export function layoutProductShape(product) {
  const name = product.name.toLowerCase();
  const variant = (product.description || "").toLowerCase();
  const category = catalogShapes[product.catalogType];
  if (category === "coffee-table" || category === "side-table") return category;
  if (category === "sofa" || /диван|sofa|divano|sectional/.test(name)) {
    if (/углов|chaise|corner|sectional|оттоманк/.test(`${name} ${variant}`)) {
      if (/прав|right|destr/.test(`${name} ${variant}`)) return "sofa-right";
      if (/лев|left|sinistr/.test(`${name} ${variant}`)) return "sofa-left";
    }
    return "sofa";
  }
  const subtype = (product.subtype || "").toLowerCase();
  const catalogCategory = (product.category || "").toLowerCase();
  const lightingShape = (text) => lightingShapes.find(([, pattern]) => pattern.test(text))?.[0];
  const light = lightingShape(subtype) || lightingShape(name) || lightingShape(catalogCategory);
  if (light) return light;

  const named = textShapes.find(([, pattern]) => pattern.test(`${name} ${subtype} ${catalogCategory}`))?.[0];
  if (["side-table", "vase"].includes(named)) return named;
  return category || named || "furniture";
}

const typicalFootprints = {
  sofa: [2100, 950], "sofa-left": [2300, 1500], "sofa-right": [2300, 1500],
  armchair: [800, 800], chair: [500, 520], stool: [450, 450], ottoman: [600, 600],
  bench: [1000, 380], daybed: [1900, 850], bed: [1600, 2000], "pet-bed": [660, 510],
  "dining-table": [1600, 850], "coffee-table": [850, 600], "side-table": [420, 420],
  "bar-table": [650, 650], "coat-rack": [420, 420],
  desk: [1200, 600], console: [1000, 330], rug: [2000, 1400],
  cabinet: [1000, 550], shelving: [900, 350], dresser: [1000, 450], nightstand: [450, 420],
  "tv-stand": [1400, 420], shelf: [780, 230], mirror: [600, 100], screen: [1000, 170],
  "shoe-rack": [700, 320], "wall-storage": [1000, 350], "living-system": [1600, 450],
  "kitchen-accessory": [280, 280], vase: [240, 240], decor: [350, 300], picture: [500, 100], plant: [500, 500],
  "floor-lamp": [350, 420], "table-lamp": [260, 260],
  pendant: [450, 450], "ceiling-light": [350, 350], sconce: [180, 220], furniture: [450, 450],
};

export function layoutFootprint(product, shape) {
  const { width, depth } = product.size || {};
  const valid = value => Number.isFinite(value) && value > 0;
  const [typicalWidth, typicalDepth] = typicalFootprints[shape] ?? typicalFootprints.furniture;
  return {
    width: valid(width) ? width : typicalWidth,
    depth: valid(depth) ? depth : typicalDepth,
    estimated: !valid(width) || !valid(depth),
  };
}
