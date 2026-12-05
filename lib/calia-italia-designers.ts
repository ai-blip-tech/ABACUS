import saverioCalia from "@/assets/brands/calia-italia/designers/saverio-calia.jpg";
import danieleDellaPorta from "@/assets/brands/calia-italia/designers/daniele-della-porta.jpg";
import bunkerStudio from "@/assets/brands/calia-italia/designers/bunker-studio-firenze.jpg";
import studioPastina from "@/assets/brands/calia-italia/designers/studio-pastina.jpg";
import graziaLionetti from "@/assets/brands/calia-italia/designers/grazia-lionetti.webp";
import centroStudi from "@/assets/brands/calia-italia/designers/centro-studi-interno-reference.jpg";
import vivi from "@/assets/brands/calia-italia/designers/vivi-for-lenoci.jpg";
import { caliaItaliaCatalogEnabled, caliaItaliaPreviewEnabled, caliaItaliaSlug } from "./calia-italia";
import type { PublicDesignerProfile } from "./public-designers";

const website = "https://www.caliaitalia.com";
const brand = "Calia Italia";

type CaliaDesignerDetails = Omit<PublicDesignerProfile, "brand" | "href" | "factories" | "previewOnly"> & {
  factorySource: string;
};

const designers: Record<string, CaliaDesignerDetails> = {
  "saverio-calia": {
    name: "Саверио Калиа",
    originalName: "Saverio Calia",
    role: "Архитектор и креативный директор",
    bio: "Саверио Калиа, архитектор и креативный директор Calia Italia, продолжает семейную историю фабрики, но не относится к ней как к музейному экспонату. В юбилейном Choco Magic он переосмыслил диван, который его отец спроектировал в 1984 году: сохранил характер посадки и изменил силуэт, добавив подлокотник, напоминающий итальянскую конфету джандуйотто. В пуфе U’Strozz отправной точкой стал другой материал: обрезки обивки, которые обычно остаются за кадром.",
    image: { src: saverioCalia.src, alt: "Портрет Саверио Калиа", caption: "Фото Calia Italia", monochrome: true },
    factorySource: `${website}/en/institutional-materials/`,
    more: { label: "Авторское интервью об U’Strozz", href: `${website}/2025/08/calia-italia-60-anni-interviste-autore-ustrozz/` },
  },
  "daniele-della-porta": {
    name: "Даниэле делла Порта",
    originalName: "Daniele Della Porta",
    role: "Архитектор и предметный дизайнер",
    bio: "Даниэле делла Порта пришёл к предметному дизайну через архитектуру и мебель, которую проектировал для своих интерьеров. В 2015 году на миланском Salone del Mobile он показал Modula, свой первый диван для Calia Italia. Позже появились работы совсем иного характера: в кресле Norman лёгкий металлический каркас контрастирует с мягкой спинкой, а округлый Dafne скрывает внутри полноценное спальное место.",
    image: { src: danieleDellaPorta.src, alt: "Портрет Даниэле делла Порта", caption: "Фото Calia Italia", monochrome: true },
    factorySource: `${website}/designer/daniele-della-porta/`,
    more: { label: "История дивана Dafne", href: `${website}/2022/06/divano-letto-design-modello-dafne-calia-italia/` },
  },
  "bunker-studio-firenze": {
    name: "Bunker Studio Firenze",
    searchAliases: ["Timothee Studio", "Temothee studio"],
    role: "Архитектурная и дизайн-студия",
    bio: "Никколо Антониелли и Козимо Бончани основали Bunker Studio во Флоренции в 2018 году. Студия проектирует интерьеры и предметы, а для Calia Italia обратилась к ландшафту Матеры. Округлые формы I Sassi напоминают известняк, веками обработанный ветром и водой. Отдельные модули можно прочитать как небольшие скульптуры или соединить в одну композицию.",
    image: {
      src: bunkerStudio.src,
      alt: "Команда Bunker Studio Firenze",
      caption: "Bunker Studio Firenze. Фото: источник Calia Italia",
      monochrome: true,
    },
    factorySource: `${website}/en/designer/timothee-studio/`,
    more: { label: "Коллекция I Sassi", href: `${website}/en/products/i-sassi/` },
  },
  "studio-pastina": {
    name: "Studio Pastina",
    role: "Дизайн-студия",
    bio: "Доменико Санторо и Франческа Пудду основали Studio Pastina в Риме в 2016 году. В диване Lazy для Calia Italia студия взяла за отправную точку обычную подушку: её мягкий контур стал основой модульной системы, которая перестраивается под разные способы отдыха. В 2020 году Lazy получил German Design Award в категории мебели.",
    image: { src: studioPastina.src, alt: "Команда Studio Pastina", caption: "Команда Studio Pastina. Источник: сайт студии", monochrome: true },
    factorySource: `${website}/en/2019/12/lazy-from-calia-italia-wins-german-design-award-2020/`,
    more: { label: "Биография Studio Pastina", href: "https://www.pastinaisgood.com/about/" },
  },
  "grazia-lionetti": {
    name: "Грация Лионетти",
    originalName: "Grazia Lionetti",
    role: "Предметный дизайнер",
    bio: "Грация Лионетти разработала кресло Hotel в сотрудничестве с архитектором Саверио Калиа. В его округлой спинке и деревянном основании читается ар-деко, но строгая геометрия уступает место мягкому, обнимающему силуэту. Проект появился в 1997 году, а в 1998-м Calia Italia представила кресло на выставке High Point Market в Северной Каролине.",
    image: {
      src: graziaLionetti.src,
      alt: "Портрет Грации Лионетти",
      caption: "Источник: каталог Salone del Mobile",
      monochrome: true,
    },
    factorySource: `${website}/prodotti/hotel-poltrona/`,
    more: { label: "Портрет в каталоге Salone del Mobile", href: "https://www.salonemilano.it/it/prodotti/calia-italia/hotel" },
  },
  "centro-studi-calia-italia": {
    name: "Centro Studi Calia Italia",
    searchAliases: ["Centro Studi Interno"],
    role: "Внутренняя дизайн-команда",
    bio: "В Centro Studi дизайнеры и специалисты Calia Italia работают над конструкцией и формой мягкой мебели. В кресле Jacob команда посмотрела на классическую бержер по-новому: знакомый силуэт получил более свободные пропорции и варианты с высокой и низкой спинкой.",
    image: {
      src: centroStudi.src,
      alt: "Рабочее пространство Centro Studi Calia Italia",
      caption: "Из профиля Centro Studi. Фото Calia Italia",
      monochrome: true,
    },
    factorySource: `${website}/designer/centro-studi-interno/`,
    more: { label: "Кресло Jacob", href: `${website}/prodotti/jacob/` },
  },
  "vito-vittorio-lenoci": {
    name: "Вито Витторио Леночи",
    originalName: "Vito Vittorio Lenoci",
    role: "Автор идеи Vivì",
    bio: "Кресло Vivì выросло из идеи Вито Витторио Леночи и посвящено ему. Модель сохранила основание Giuggiola, похожее на шлейф вечернего платья, но высокая спинка сделала её силуэт камерным.",
    image: { src: vivi.src, alt: "Кресло Vivì с высокой спинкой", caption: "Кресло Vivì, Calia Italia", monochrome: true },
    factorySource: `${website}/prodotti/vivi/`,
  },
};

export function caliaItaliaDesignerProfile(slug: string): PublicDesignerProfile | undefined {
  if (!caliaItaliaCatalogEnabled() || !Object.hasOwn(designers, slug)) return;
  const { factorySource, ...profile } = designers[slug];
  return {
    ...profile,
    brand,
    href: `/catalog/brands/${caliaItaliaSlug}/designers/${slug}`,
    factories: [{ name: brand, source: factorySource }],
    previewOnly: caliaItaliaPreviewEnabled(),
  };
}

export function caliaItaliaDesignerCards() {
  return Object.keys(designers).flatMap(slug => caliaItaliaDesignerProfile(slug) ?? []);
}
