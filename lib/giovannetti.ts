import type { BrandGalleryPhoto, PublicBrandProfile } from "./public-brand-profiles";
import type { PublicDesignerProfile } from "./public-designers";

import { giovannettiCatalogEnabled } from "./giovannetti-catalog";
export { giovannettiLogo } from "./giovannetti-catalog";

export const giovannettiSlug = "giovannetti";
export const giovannettiName = "Giovannetti Collezioni";
export const giovannettiHref = "/catalog/brands/giovannetti";
const site = "https://www.giovannetticollezioni.it";
const assets = "/catalog-brand-photos/giovannetti";

function photo(file: string, title: string, alt: string, caption?: string): BrandGalleryPhoto {
  return { src: assets + "/" + file, title, alt, caption };
}

const anfibio = [
  photo("anfibio-sofa.webp", "Диван", "Anfibio в конфигурации дивана"),
  photo("anfibio-bed.webp", "Кровать", "Разложенный Anfibio в конфигурации кровати"),
  photo("anfibio-relax.webp", "Релакс", "Anfibio в конфигурации для отдыха"),
  photo("anfibio-atoll.webp", "Атолл", "Anfibio в круговой конфигурации «Атолл»"),
];
const bazaar = [
  photo("bazaar.webp", "Bazaar", "Розовые модули дивана Bazaar группы Superstudio", "Superstudio. Фото Giovannetti Collezioni."),
  photo("bazaar-alternate.webp", "Bazaar · второй кадр", "Изогнутые модули Bazaar с высокой спинкой", "Superstudio. Фото Giovannetti Collezioni."),
];
const papillon = photo("papillon.jpg", "Papillon", "Кресло Papillon Гвидо Розати в трёх положениях");
const flower = photo("flower.webp", "Flower", "Кресла Flower Сандро Сантантонио в разных цветах");
const bolle = photo("bolle.webp", "Bolle", "Кресла Bolle Серджо Джобби с круглыми отверстиями в спинках");
const boss = photo("boss.webp", "Boss", "Диван Boss Паоло Пивы в интерьере");
const anemone = photo("anemone.webp", "Anemone", "Три кресла Anemone Джанкарло Дзема");

const designers: Record<string, PublicDesignerProfile> = {
  "alessandro-becchi": {
    name: "Алессандро Бекки",
    originalName: "Alessandro Becchi",
    role: "Промышленный дизайнер",
    bio: "Бекки проектировал мебель, которой не обязательно оставаться одной и той же вещью весь день. В Anfibio, созданном для Giovannetti по идее Бенито Джованнетти, широкий мягкий валик становится то спинкой дивана, то частью кровати. В 1972 году Anfibio показали в MoMA на выставке об итальянском дизайне. Для фабрики это стало началом продолжительного сотрудничества: Бекки разрабатывал диваны-кровати Only You, Brando и Diletto, а также серию кресел Le Bugie.",
    brand: giovannettiName,
    href: giovannettiHref + "/designers/alessandro-becchi",
    image: { src: assets + "/benito-becchi-archive.jpg", alt: "Бенито Джованнетти и Алессандро Бекки", caption: "Бенито Джованнетти и Алессандро Бекки. Архив Giovannetti Collezioni, каталог фабрики, стр. 139." },
    factories: [{ name: giovannettiName, source: site + "/en/furniture/anfibio-en/", backlinkLabel: "О фабрике Giovannetti" }],
    editorialWorks: { title: "Работы для Giovannetti", photos: anfibio },
    more: { label: "Алессандро Бекки в MoMA", href: "https://www.moma.org/artists/421-alessandro-becchi" },
  },
  "superstudio": {
    name: "Superstudio",
    role: "Архитектурная группа",
    bio: "Superstudio возникла во Флоренции в 1966 году. Группа работала между архитектурой, выставкой и предметным дизайном. Для Giovannetti она придумала Bazaar — изогнутую систему сидений, которая образует отдельное пространство внутри комнаты. Сотрудничество не ограничилось ею: в архиве фабрики сохранились Onos, Teso и Lambda. Один из диванов Bazaar находится в коллекции Центра Помпиду.",
    brand: giovannettiName,
    href: giovannettiHref + "/designers/superstudio",
    image: { src: assets + "/superstudio.webp", alt: "Три участника группы Superstudio", caption: "Адольфо Наталини, Кристиано Торальдо ди Франча, Джан Пьеро Фрассинелли. Архив Giovannetti Collezioni." },
    factories: [{ name: giovannettiName, source: site + "/en/superstudio-group/", backlinkLabel: "О фабрике Giovannetti" }],
    editorialWorks: { title: "Работы для Giovannetti", photos: bazaar },
    more: { label: "Superstudio в MoMA", href: "https://www.moma.org/artists/5733-superstudio" },
  },
  "guido-rosati": {
    name: "Гвидо Розати",
    originalName: "Guido Rosati",
    role: "Дизайнер",
    bio: "В своей римской студии Гвидо Розати исследовал, как сделать мебель многофункциональной без сложных действий. Для Giovannetti он спроектировал Papillon: стоит повернуть кресло на 90 градусов, и то, что было сиденьем, станет спинкой. Так один предмет работает и у стола, и в зоне разговора. Розати также проектировал светильники и мягкую мебель, но Papillon особенно ясно показывает его интерес к предметам, которые можно использовать по-разному.",
    brand: giovannettiName,
    href: giovannettiHref + "/designers/guido-rosati",
    image: { src: assets + "/papillon.jpg", alt: "Кресло Papillon Гвидо Розати в трёх положениях", caption: "Papillon в трёх положениях. Фото Giovannetti Collezioni." },
    factories: [{ name: giovannettiName, source: site + "/en/furniture/papillon-en/", backlinkLabel: "О фабрике Giovannetti" }],
    editorialWorks: { title: "Работы для Giovannetti", photos: [papillon] },
    more: { label: "Papillon в MuDeTo", href: "https://www.mudeto.it/product/papillon/" },
  },
  "sandro-santantonio": {
    name: "Сандро Сантантонио",
    originalName: "Sandro Santantonio",
    role: "Дизайнер",
    bio: "Сантантонио учился в миланской Академии Брера, а в 2004 году основал собственную студию. В кресле Flower для Giovannetti он превратил изгиб лепестка в опору для тела: объёмная верхняя часть будто раскрывается над тонким основанием. В других работах для фабрики этот интерес к пластике формы заметен в модульной линии Dune и столе Wave.",
    brand: giovannettiName,
    href: giovannettiHref + "/designers/sandro-santantonio",
    image: { src: assets + "/flower.webp", alt: "Кресла Flower Сандро Сантантонио в разных цветах", caption: "Flower. Фото Giovannetti Collezioni." },
    factories: [{ name: giovannettiName, source: site + "/en/furniture/flower-en/", backlinkLabel: "О фабрике Giovannetti" }],
    editorialWorks: { title: "Работы для Giovannetti", photos: [flower] },
  },
  "sergio-giobbi": {
    name: "Серджо Джобби",
    originalName: "Sergio Giobbi",
    role: "Архитектор и дизайнер",
    bio: "Джобби получил архитектурное образование во Флоренции и работал ассистентом Леонардо Савьоли. В предметном дизайне его интересовали движение и возможности материалов: как формовать непривычный объём и сделать его удобным. С Giovannetti он сотрудничает с 1990-х. Его кресло Bolle похоже на мягкий пузырь; круглое отверстие в спинке делает округлую форму зрительно легче.",
    brand: giovannettiName,
    href: giovannettiHref + "/designers/sergio-giobbi",
    image: { src: assets + "/bolle.webp", alt: "Кресла Bolle Серджо Джобби с круглыми отверстиями в спинках", caption: "Bolle. Фото Giovannetti Collezioni." },
    factories: [{ name: giovannettiName, source: site + "/arredo/bolle/", backlinkLabel: "О фабрике Giovannetti" }],
    editorialWorks: { title: "Работы для Giovannetti", photos: [bolle] },
  },
  "paolo-piva": {
    name: "Паоло Пива",
    originalName: "Paolo Piva",
    role: "Архитектор и дизайнер",
    bio: "Паоло Пива родился в Адрии, изучал архитектуру в Венеции и работал между итальянской и австрийской школами дизайна. Для Giovannetti он создал Boss: в этом низком диване широкие подушки и плавный контур работают на ощущение покоя. Boss показывает другую сторону фабрики: эксперимент может быть тихим, без яркого цвета и механизма трансформации.",
    brand: giovannettiName,
    href: giovannettiHref + "/designers/paolo-piva",
    image: { src: assets + "/boss.webp", alt: "Диван Boss Паоло Пивы в интерьере", caption: "Boss. Фото Giovannetti Collezioni." },
    factories: [{ name: giovannettiName, source: site + "/arredo/boss/", backlinkLabel: "О фабрике Giovannetti" }],
    editorialWorks: { title: "Работы для Giovannetti", photos: [boss] },
    more: { label: "Профиль Паоло Пивы в B&B Italia", href: "https://www.bebitalia.com/it-it/paolo-piva" },
  },
  "giancarlo-zema": {
    name: "Джанкарло Дзема",
    originalName: "Giancarlo Zema",
    role: "Архитектор и дизайнер",
    bio: "Дзема основал в Риме архитектурную студию, которая работает, в том числе, с плавучими сооружениями и морскими проектами. В кресле Anemone для Giovannetti тот же круг образов стал мебелью: мягкие объёмы расходятся от основания и окружают сидящего, напоминая морскую актинию. Цвет здесь подчёркивает, из скольких отдельных объёмов собрана форма.",
    brand: giovannettiName,
    href: giovannettiHref + "/designers/giancarlo-zema",
    image: { src: assets + "/anemone.webp", alt: "Три кресла Anemone Джанкарло Дзема", caption: "Anemone. Фото Giovannetti Collezioni." },
    factories: [{ name: giovannettiName, source: site + "/", backlinkLabel: "О фабрике Giovannetti" }],
    editorialWorks: { title: "Работы для Giovannetti", photos: [anemone] },
    more: { label: "Биография Джанкарло Дзема", href: "https://www.giancarlozema.com/biography/" },
  },
};

export function giovannettiDesignerProfile(slug: string): PublicDesignerProfile | undefined {
  return Object.hasOwn(designers, slug) ? designers[slug] : undefined;
}

export function giovannettiDesignerCards() {
  return Object.values(designers);
}

export const giovannettiProfile: PublicBrandProfile = {
  displayName: giovannettiName,
  listWithoutProducts: true,
  logoInset: true,
  catalogPending: !giovannettiCatalogEnabled(),
  officialUrl: site + "/en/",
  origin: ["Италия", "Тоскана"],
  tagline: "Мебель, которая не стоит на месте.",
  intro: "Диван расправляется во всю длину и становится кроватью. Кресло переворачивается, и его спинка становится сиденьем. А несколько мягких модулей складываются в маленькую комнату для разговора. Так тосканская фабрика Giovannetti с 1960-х переосмысливает привычные предметы и то, как мы ими пользуемся.",
  hero: { src: assets + "/anfibio-cover.webp", alt: "Мягкий диван Anfibio фабрики Giovannetti Collezioni", caption: "Anfibio · Алессандро Бекки" },
  featuredSourceIds: [],
  metadata: {
    title: "Giovannetti Collezioni — итальянская дизайнерская мебель | Room Design",
    description: "История тосканской фабрики Giovannetti Collezioni: Anfibio в MoMA, Bazaar группы Superstudio, Papillon и дизайнеры, которые создали эти предметы.",
  },
  aboutHeadline: "В Тоскане, где мебель стала экспериментом",
  aboutText: "История Giovannetti началась в 1960-х. Бенито Джованнетти приглашал дизайнеров, готовых пересмотреть само устройство привычных вещей. Мебель могла менять форму и назначение, а иногда и то, как люди располагаются в комнате. Из этого интереса выросли сотрудничество с флорентийской группой Superstudio и работа с Алессандро Бекки. Сегодня фабрика находится в Казальгуиди, близ Пистойи, и продолжает вручную изготавливать свои предметы.",
  aboutImage: {
    src: assets + "/benito-archive.jpeg",
    alt: "Санте Монакези, Бенито Джованнетти и Никола Мария Мартино",
    caption: "Санте Монакези, Бенито Джованнетти, Никола Мария Мартино. Архив Giovannetti Collezioni.",
  },
  facts: [],
  gallery: [],
  aboutSections: [
    {
      title: "Bazaar. Комната внутри комнаты",
      text: "В конце 1960-х Superstudio придумала для Giovannetti Bazaar: ряд изогнутых мягких модулей, которые можно собрать в полукруг. Высокая спинка отгораживает сидящих от остального помещения, а ворсистая обивка смягчает ощущение замкнутого пространства. Получается не столько диван вдоль стены, сколько собственный уголок для разговора. Один из диванов Bazaar хранится в коллекции Центра Помпиду в Париже.",
      photos: bazaar,
      links: [{ label: "Bazaar в Центре Помпиду", href: "https://www.centrepompidou.fr/en/ressources/oeuvre/cgj9joM" }],
    },
    {
      title: "Милан, 1970. Гость с Луны",
      text: "Согласно архиву Giovannetti, в 1970 году на миланском Salone del Mobile у стенда фабрики остановился Нил Армстронг. В каталоге сохранился снимок: рядом с астронавтом стоят Грациано Джованнетти и дизайнер Алессандро Бекки. Фабрика вспоминает, что внимание Армстронга привлёк именно Bazaar. Мягкая капсула Superstudio и человек, побывавший на Луне, встретились на одной мебельной выставке.",
      photos: [photo("armstrong-1970.jpg", "Милан, 1970", "Нил Армстронг, Грациано Джованнетти и Алессандро Бекки", "Нил Армстронг, Грациано Джованнетти и Алессандро Бекки. Salone del Mobile, Милан, 1970. Архив Giovannetti Collezioni.")],
      compactPhotos: true,
      links: [{ label: "Архивный снимок в каталоге фабрики", href: "https://www.giovannetticollezioni.it/wp-content/uploads/2025/10/Catalogo-Giovannetti_Ottobre2025.pdf#page=140" }],
    },
    {
      title: "Anfibio. Из гостиной в MoMA",
      text: "Идею Anfibio предложил Бенито Джованнетти, а разработал диван Алессандро Бекки. Его широкий мягкий валик становится то спинкой, то частью ложа. Трансформация здесь видна и ощутима: один предмет служит диваном, кроватью или местом для отдыха, а в конфигурации «атолл» приглашает сесть лицом друг к другу. В 1972 году Anfibio показали на выставке Italy: The New Domestic Landscape в нью-йоркском MoMA. Музей хранит экземпляр, датированный 1971 годом.",
      photos: anfibio,
      archivePhoto: photo("anfibio-archive.webp", "Anfibio · семейный архив", "Архивная фотография Anfibio", "Семейный архив Giovannetti Collezioni."),
      links: [{ label: "Anfibio в MoMA", href: "https://www.moma.org/collection/works/3303/" }],
    },
    {
      title: "Papillon. Поворот на 90°",
      text: "В Papillon Гвидо Розати добился перемены одним движением: нужно повернуть кресло на четверть оборота, и спинка с сиденьем поменяются местами. Один предмет по-разному работает у обеденного стола и в зоне беседы. На фотографиях трёх ракурсов видно, как простая форма выдерживает обе роли.",
      photos: [papillon],
      links: [{ label: "Papillon в MuDeTo", href: "https://www.mudeto.it/product/papillon/" }],
    },
    {
      title: "После классики",
      text: "Giovannetti не остановилась на мебели-трансформерах. В Flower Сандро Сантантонио раскрыл сиденье, словно венчик цветка. В Bolle Серджо Джобби сделал мягкое кресло похожим на пузырь с круглым отверстием. А у Anemone Джанкарло Дзема собрал сиденье из объёмных лепестков, которые окружают человека. У каждого предмета свой характер, но все три показывают, что у фабрики сохранился вкус к игре с формой.",
      photos: [flower, bolle, anemone],
    },
  ],
  designers: Object.values(designers),
  resourcesTitle: "Источники",
  resources: [
    { title: "Официальный сайт Giovannetti Collezioni", description: "История фабрики и коллекции.", href: site + "/en/" },
    { title: "Архив фабрики", description: "Семейные фотографии и ранние работы.", href: site + "/ricordi-di-famiglia/" },
    { title: "Музейные источники", description: "Anfibio в коллекции MoMA.", href: "https://www.moma.org/collection/works/3303/" },
  ],
};
