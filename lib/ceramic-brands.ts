import type { PublicBrandProfile } from "./public-brand-profiles";
import type { PublicDesignerProfile } from "./public-designers";
import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { normalizeCatalogText, publicBrandSlug } from "./public-catalog.ts";
import { publicProductCollection } from "./public-product-collection.ts";

const previewOnly = process.env.NODE_ENV !== "production";
const image = (slug: string) => `/catalog-brand-photos/ceramics/${slug}.webp`;

export const ceramicDesigners: Record<string, PublicDesignerProfile> = {
  "francesc-rife": {
    "name": "Франсеск Рифе",
    previewOnly,
    "originalName": "Francesc Rifé",
    "role": "Предметный дизайнер и дизайнер интерьеров",
    "bio": "Франсеск Рифе основал студию в Барселоне в 1994 году. В коллекциях Fe и Pols для NADIS DESIGN он работает с пропорциями и ритмом элементов, сочетая крупные плиты, узкие детали и мозаику.",
    "brand": "NADIS DESIGN",
    "href": "/catalog/brands/nadis-design/designers/francesc-rife",
    "factories": [
      {
        "name": "NADIS DESIGN",
        "source": "https://nadisdesign.com/en/francesc-rife-2/"
      }
    ],
    image: { src: image("francesc-rife"), alt: "Портрет · Франсеск Рифе", caption: "Фото NADIS DESIGN" },
  },
  "inma-bermudez": {
    "name": "Инма Бермудес",
    previewOnly,
    "originalName": "Inma Bermúdez",
    "role": "Промышленный дизайнер",
    "bio": "Инма Бермудес открыла собственную студию в 2007 году. Для NADIS DESIGN она создала Albertina, Matilda, Roberta и Valentina. Цветные элементы Valentina отсылают к узорным полам испанского Средиземноморья.",
    "brand": "NADIS DESIGN",
    "href": "/catalog/brands/nadis-design/designers/inma-bermudez",
    "factories": [
      {
        "name": "NADIS DESIGN",
        "source": "https://nadisdesign.com/en/inma-bermudez-2/"
      }
    ],
    image: { src: image("inma-bermudez"), alt: "Портрет · Инма Бермудес", caption: "Фото NADIS DESIGN" },
  },
  "jorge-herrera": {
    "name": "Хорхе Эррера",
    previewOnly,
    "originalName": "Jorge Herrera",
    "role": "Промышленный дизайнер",
    "bio": "Хорхе Эррера работает в Валенсии. Для NADIS DESIGN он разработал Sembra, коллекцию с природными фактурами. Arctic Tones фабрика также представляет как совместную работу.",
    "brand": "NADIS DESIGN",
    "href": "/catalog/brands/nadis-design/designers/jorge-herrera",
    "factories": [
      {
        "name": "NADIS DESIGN",
        "source": "https://nadisdesign.com/en/jorge-herrera-2-2/"
      }
    ],
    image: { src: image("jorge-herrera"), alt: "Портрет · Хорхе Эррера", caption: "Фото NADIS DESIGN" },
  },
  "jim-chen": {
    "name": "Джим Чен",
    previewOnly,
    "originalName": "Jim Chen",
    "role": "Дизайнер проекта FIUME",
    "bio": "Джим Чен указан как автор проекта FIUME в записи Red Dot за 2023 год. Источником рисунка серии стала долина Валь-ди-Фасса в Доломитах.",
    "brand": "NANOGRESS",
    "href": "/catalog/brands/nanogress/designers/jim-chen",
    "factories": [
      {
        "name": "NANOGRESS",
        "source": "https://www.red-dot.org/project/fiume-restore-the-secret-nature-of-the-dolomites-63084"
      }
    ],
    editorialWorks: {
      title: "Серия Fiume",
      photos: [{ src: image("fiume"), alt: "Рисунок поверхности Fiume", title: "Fiume", caption: "Изображение коллекции NORR Ceramic" }],
    },
  },
};

export function ceramicDesignerProfile(brand: string, slug: string) {
  const designer = Object.hasOwn(ceramicDesigners, slug) ? ceramicDesigners[slug] : undefined;
  return designer?.factories.some(factory => publicBrandSlug(factory.name) === brand) ? designer : undefined;
}

const nadisAuthors: Readonly<Record<string, string>> = {
  fe: "francesc-rife", pols: "francesc-rife",
  albertina: "inma-bermudez", matilda: "inma-bermudez", roberta: "inma-bermudez", valentina: "inma-bermudez",
  sembra: "jorge-herrera",
};

export function ceramicProductDesigner(product: FurnitureCatalogProduct) {
  if (publicBrandSlug(product.brand) !== "nadis-design") return;
  const collection = normalizeCatalogText(publicProductCollection(product)?.name ?? "");
  return ceramicDesignerProfile("nadis-design", nadisAuthors[collection]);
}

export const ceramicBrandProfiles: Record<string, PublicBrandProfile> = {
  "ascale": {
    previewOnly,
    titleInLogo: true,
    "displayName": "ASCALE",
    "heading": "ASCALE",
    "origin": [
      "Испания",
      "Керамические поверхности"
    ],
    "tagline": "Крупноформатные поверхности для архитектуры и интерьера.",
    "intro": "У ASCALE важен масштаб: на большой плите прожилки читаются как цельный рисунок, а не как повторяющийся орнамент. Это хорошо видно на светлом Crystal Lux White, где тонкие линии проходят по всей поверхности.",
    "officialUrl": "https://ascale.es/en/",
    "aboutHeadline": "О фабрике ASCALE",
    "aboutText": "ASCALE выпускает плиты из спечённого камня в Л’Алькоре, в испанской провинции Кастельон. Бренд входит в Grupo Pamesa. В каталоге встречаются разные форматы, отделки и толщины: одна поверхность может иметь варианты для облицовки или изготовления столешниц. Назначение и способ обработки проверяют по документации конкретной плиты, а не по названию рисунка. Crystal Lux White и Aura Lux White показывают два разных прочтения светлого камня: от тонких прожилок до более выразительного рисунка.",
    "metadata": {
      "title": "ASCALE — крупноформатные плиты | Room Design",
      "description": "У ASCALE важен масштаб: на большой плите прожилки читаются как цельный рисунок, а не как повторяющийся орнамент. Это хорошо видно на светлом Crystal Lux White, где тонкие линии проходят по всей поверхности."
    },
    "resources": [
      {
        "title": "Crystal Lux White",
        "href": "https://ascale.es/en/materiales/crystal-lux-white/",
        "description": "Материалы производителя"
      }
    ],
    "hero": { src: image("ascale-hero"), alt: "Crystal Lux White в интерьере", caption: "Crystal Lux White" },
    "aboutImage": { src: image("ascale"), alt: "Crystal Lux White в интерьере", caption: "Коллекция Crystal Lux White" },
    "featuredSourceIds": [],
    "facts": [],
    "gallery": [],
  },
  "cifre": {
    previewOnly,
    titleInLogo: true,
    "displayName": "CIFRE",
    "heading": "CIFRE",
    "origin": [
      "Испания",
      "Керамические поверхности"
    ],
    "tagline": "От спокойного рисунка камня до ритма узкой плитки.",
    "intro": "Cifre Cerámica выпускает и крупные поверхности, где важен непрерывный рисунок, и узкие планки, где характер стены задаёт сама раскладка. У матовой Join это особенно заметно: одни и те же элементы дают разный ритм в горизонтальной и вертикальной укладке.",
    "officialUrl": "https://cifreceramica.com/en/",
    "aboutHeadline": "О фабрике CIFRE",
    "aboutText": "Братья Хосе и Энрике Сифре основали компанию в 1991 году. Фабрика из Онды развивает керамогранит и керамическую облицовку, а коллекциями занимается собственная дизайн-команда. В Anima отправной точкой стал рисунок мрамора. В Join, наоборот, выразительность складывается из пропорций узких элементов, оттенков и швов. Это два разных подхода к поверхности: дать рисунку материала занять всю плоскость или собрать рисунок из отдельных деталей.",
    "metadata": {
      "title": "CIFRE — керамика и керамогранит | Room Design",
      "description": "Cifre Cerámica выпускает и крупные поверхности, где важен непрерывный рисунок, и узкие планки, где характер стены задаёт сама раскладка. У матовой Join это особенно заметно: одни и те же элементы дают разный ритм в горизонтальной и вертикальной укладке."
    },
    "resources": [
      {
        "title": "Join",
        "href": "https://cifreceramica.com/en/collections/join/",
        "description": "Материалы производителя"
      }
    ],
    "hero": { src: image("cifre-hero"), alt: "Join в интерьере", caption: "Join" },
    "aboutImage": { src: image("cifre"), alt: "Join в интерьере", caption: "Коллекция Join" },
    "featuredSourceIds": [],
    "facts": [],
    "gallery": [],
  },
  "geotiles": {
    previewOnly,
    titleInLogo: true,
    "displayName": "GEOTILES",
    "heading": "GEOTILES",
    "origin": [
      "Испания",
      "Керамические поверхности"
    ],
    "tagline": "Керамика и керамогранит от плитки до больших плит.",
    "intro": "Geotiles работает с тем, как один и тот же рисунок воспринимается в разных масштабах. В Messa можно перейти от плитки к крупной плите и сохранить общий характер поверхности: спокойные переходы оттенков без резких прожилок.",
    "officialUrl": "https://www.geotiles.com/en/",
    "aboutHeadline": "О фабрике GEOTILES",
    "aboutText": "Geotiles появилась в 1999 году в составе Grupo Pamesa и работает в Вила-реале, в провинции Кастельон. В ассортименте марки есть керамогранит и настенная керамика. В отдельных коллекциях, например Messa White и Alabastrino Marfil, фабрика предлагает плиты 120 × 280 см толщиной 6 мм. Такой размер позволяет сохранить больше цельного рисунка на стене, но размеры, отделку и назначение сверяют для каждой позиции.",
    "metadata": {
      "title": "GEOTILES — керамика и крупноформатные плиты | Room Design",
      "description": "Geotiles работает с тем, как один и тот же рисунок воспринимается в разных масштабах. В Messa можно перейти от плитки к крупной плите и сохранить общий характер поверхности: спокойные переходы оттенков без резких прожилок."
    },
    "resources": [
      {
        "title": "Messa",
        "href": "https://www.geotiles.com/en/serie/messa/",
        "description": "Материалы производителя"
      }
    ],
    "hero": { src: image("geotiles-hero"), alt: "Messa в интерьере", caption: "Messa" },
    "aboutImage": { src: image("geotiles"), alt: "Messa в интерьере", caption: "Коллекция Messa" },
    "featuredSourceIds": [],
    "facts": [],
    "gallery": [],
  },
  "mayolica": {
    previewOnly,
    titleInLogo: true,
    "displayName": "MAYOLICA",
    "heading": "MAYOLICA",
    "origin": [
      "Испания",
      "Керамические поверхности"
    ],
    "tagline": "Малый формат, цвет и ритм швов.",
    "intro": "У Mayolica стена напоминает композицию из отдельных штрихов. Небольшой формат подчёркивает пропорции плитки, а глазурь меняет характер плоскости в зависимости от света и оттенка.",
    "officialUrl": "https://www.mayolica.es/",
    "aboutHeadline": "О фабрике MAYOLICA",
    "aboutText": "Mayolica основана Антонио Кастильо Латорре в 1985 году в Л’Алькоре, в районе испанского керамического производства. Исторически фабрика специализировалась на малом формате. Сегодня в её ассортименте есть и керамогранит, и керамическая облицовка. В Altea узкие цветные элементы позволяют строить поверхность не только из цвета, но и из ритма: вертикаль визуально вытягивает стену, горизонталь даёт другой рисунок.",
    "metadata": {
      "title": "MAYOLICA — керамика малого формата | Room Design",
      "description": "У Mayolica стена напоминает композицию из отдельных штрихов. Небольшой формат подчёркивает пропорции плитки, а глазурь меняет характер плоскости в зависимости от света и оттенка."
    },
    "resources": [
      {
        "title": "Altea",
        "href": "https://www.mayolica.es/product/altea-white/",
        "description": "Материалы производителя"
      }
    ],
    "hero": { src: image("mayolica"), alt: "Altea в интерьере", caption: "Altea" },
    "aboutImage": { src: image("mayolica"), alt: "Altea в интерьере", caption: "Коллекция Altea" },
    "featuredSourceIds": [],
    "facts": [],
    "gallery": [],
  },
  "nadis-design": {
    previewOnly,
    titleInLogo: true,
    "displayName": "NADIS DESIGN",
    "heading": "NADIS DESIGN",
    "origin": [
      "Испания",
      "Керамические поверхности"
    ],
    "tagline": "Керамические коллекции, в которых виден почерк автора.",
    "intro": "У NADIS DESIGN одна поверхность складывается из крупной плиты и узких деталей, другая из спокойного фона и цветного рисунка. Здесь декоративные элементы не добавлены в конце: они определяют композицию с самого начала.",
    "officialUrl": "https://nadisdesign.com/en/",
    "aboutHeadline": "О фабрике NADIS DESIGN",
    "aboutText": "Испанская марка из провинции Кастельон работает с приглашёнными авторами. В Fe Франсеск Рифе сочетает крупные плиты, узкие элементы и мозаику. Инма Бермудес в Valentina противопоставляет спокойный фон с рисунком известняка цветным деталям, отсылающим к традиционным узорным полам востока Испании. В Sembra Хорхе Эррера обращается к природной фактуре и неровностям материала.",
    "metadata": {
      "title": "NADIS DESIGN — керамические коллекции | Room Design",
      "description": "У NADIS DESIGN одна поверхность складывается из крупной плиты и узких деталей, другая из спокойного фона и цветного рисунка. Здесь декоративные элементы не добавлены в конце: они определяют композицию с самого начала."
    },
    "resources": [
      {
        "title": "Дизайнеры NADIS DESIGN",
        "href": "https://nadisdesign.com/en/designers/",
        "description": "Материалы производителя"
      }
    ],
    "hero": { src: image("nadis-design-hero"), alt: "Valentina в интерьере", caption: "Valentina" },
    "aboutImage": { src: image("nadis-design"), alt: "Valentina в интерьере", caption: "Коллекция Valentina" },
    "featuredSourceIds": [],
    "facts": [],
    "gallery": [],
    "designers": Object.values(ceramicDesigners).filter(designer => designer.brand === "NADIS DESIGN"),
  },
  "nanogress": {
    previewOnly,
    titleInLogo: true,
    "displayName": "NANOGRESS",
    "heading": "NANOGRESS",
    "origin": [
      "Международная марка",
      "Фошань и Милан"
    ],
    "tagline": "Крупноформатный керамогранит с рисунком природных материалов.",
    "intro": "Nanogress по-разному передаёт характер камня: Fano передаёт сдержанный рисунок скальной породы, а у Fiume внимание притягивает движение прожилок. В одних проектах поверхность работает как фон, в других становится главным рисунком помещения.",
    "officialUrl": "https://www.nanogressgroup.com/",
    "aboutHeadline": "О фабрике NANOGRESS",
    "aboutText": "Nanogress разрабатывает керамические поверхности с командами в Италии и Китае. Компания указывает производство и продажи керамогранита и керамической плитки, а китайское подразделение базируется в Фошане. Кроме рисунков камня и мрамора, в ассортименте есть коллекции под бетон, дерево и терраццо. Fiume и Fano отмечены Red Dot за предметный дизайн в 2023 году. Речь о сериях, представленных на премию, а не об автоматической награде каждого магазинного артикула.",
    "metadata": {
      "title": "NANOGRESS — крупноформатный керамогранит | Room Design",
      "description": "Nanogress по-разному передаёт характер камня: Fano передаёт сдержанный рисунок скальной породы, а у Fiume внимание притягивает движение прожилок. В одних проектах поверхность работает как фон, в других становится главным рисунком помещения."
    },
    "resources": [
      {
        "title": "Fano",
        "href": "https://www.nanogressgroup.com/fano/",
        "description": "Материалы производителя"
      }
    ],
    "hero": { src: image("nanogress"), alt: "Fano в интерьере", caption: "Fano" },
    "aboutImage": { src: image("nanogress"), alt: "Fano в интерьере", caption: "Коллекция Fano" },
    "featuredSourceIds": [],
    "facts": [],
    "gallery": [],
    "designers": Object.values(ceramicDesigners).filter(designer => designer.brand === "NANOGRESS"),
  },
};

export function isCeramicBrand(slug: string) {
  return Object.hasOwn(ceramicBrandProfiles, slug);
}
