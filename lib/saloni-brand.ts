import type { PublicBrandProfile } from "./public-brand-profiles";

export const saloniSlug = "saloni";

export const saloniPublished = () => process.env.ROOM_DESIGN_SALONI_ENABLED === "1";
export const saloniPreview = () => process.env.NODE_ENV !== "production" && process.env.ROOM_DESIGN_SALONI_PREVIEW === "1";

export function isSaloniCatalogImage(path: string) {
  return (saloniPreview() || saloniPublished()) && /^\/brands\/saloni\/products\/[a-z0-9-]+\/(?:cover|white-background|view-[1-9][0-9]*)\.webp$/.test(path);
}

const assets = "/brands/saloni";
export const saloniLogo = `${assets}/logotype.svg`;

export const saloniProfile: PublicBrandProfile = {
  displayName: "Saloni",
  heading: "Мебельная фабрика Saloni",
  logoInset: true,
  listWithoutProducts: true,
  officialUrl: "https://saloni.com.tr/about-us/",
  origin: ["Турция · с 2000 года"],
  intro: "Saloni начинала с мягкой мебели в Инегёле. Сегодня фабрика выпускает модульные диваны, кресла и мебель для столовых и спален. В её коллекциях форма начинается с практических решений: из каких секций сложится диван, как будут сочетаться обивки и какую роль мебель займёт в комнате.",
  hero: {
    src: `${assets}/cubic.webp`, mobileSrc: `${assets}/cubic-mobile.webp`,
    alt: "Светлый модульный диван Cubic в гостиной с панорамными окнами",
    caption: "Cubic",
  },
  featuredSourceIds: [],
  emptyCatalogText: "Товары Saloni пока не опубликованы в каталоге Room Design.",
  metadata: {
    title: "Saloni — турецкая мебель и модульные диваны | Room Design",
    description: "Saloni — мебельная фабрика из Инегёля, Турция. История фабрики, модульные диваны и коллекции мебели для гостиной, столовой и спальни.",
  },
  aboutHeadline: "Saloni. Мебель, которая начинается с конструкции",
  aboutEmphasis: "Cubic",
  aboutText: [
    "В 2000 году в Инегёле, в турецкой провинции Бурса, начали выпускать мягкую мебель под именем LEMA. Три года спустя появилось имя Saloni. Фабрика выросла из производства диванов в производителя мебели для всего дома, но именно мягкая мебель лучше всего объясняет её подход.",
    "У Saloni есть собственная команда разработки: здесь проектируют конструкции и механизмы, делают прототипы и проверяют материалы. Хороший пример такого подхода даёт Cubic. В этой модульной коллекции столик может стать частью самого дивана, а сочетание секций меняет его силуэт. За счёт таких деталей форма работает на повседневные привычки: в одной композиции удобно собраться вместе, в другой появляется место для книги или чашки.",
    "Сегодня у Saloni есть коллекции для гостиной, столовой и спальни. От пластики модульного дивана до формы обеденного стола: в разных коллекциях связь между устройством мебели и характером комнаты раскрывается по-разному.",
  ],
  aboutImage: {
    src: `${assets}/workshop.webp`, mobileSrc: `${assets}/workshop-mobile.webp`,
    alt: "Мастер обрабатывает деревянную деталь на верстаке в мастерской Saloni",
  },
  facts: [],
  gallery: [],
  resources: [],
};
