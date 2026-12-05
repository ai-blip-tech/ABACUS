import caliaItaliaLogo from "@/assets/brands/calia-italia/logo.webp";
import iSassi from "@/assets/brands/calia-italia/i-sassi.webp";
import chocoMagic from "@/assets/brands/calia-italia/choco-magic.webp";
import iSassiExhibition from "@/assets/brands/calia-italia/i-sassi-exhibition.webp";
import hotelExhibition from "@/assets/brands/calia-italia/hotel-exhibition.webp";
import normanInterior from "@/assets/brands/calia-italia/norman-interior.webp";
import ustrozzTextiles from "@/assets/brands/calia-italia/ustrozz-textiles.webp";
import type { PublicBrandProfile } from "./public-brand-profiles";

const website = "https://www.caliaitalia.com";
const chocoMagicPhoto = {
  src: chocoMagic.src,
  alt: "Кожаный диван Choco Magic коньячного цвета с округлыми подлокотниками в шоуруме",
  title: "Диван Choco Magic",
};

import { caliaItaliaPreviewEnabled } from "./calia-italia";

export const caliaItaliaLogoSrc = caliaItaliaLogo.src;

export const caliaItaliaProfile: PublicBrandProfile = {
  displayName: "Calia Italia",
  get previewOnly() { return caliaItaliaPreviewEnabled(); },
  manufacturer: "Мебельная фабрика",
  officialUrl: `${website}/en/`,
  origin: ["Италия, Матера", "С 1965 года"],
  intro: "Итальянские диваны и кресла из Матеры. Calia Italia выросла из столярного ремесла и сделала комфорт отправной точкой проекта: он определяет не только мягкость посадки, но и то, как устроена сама форма.",
  hero: {
    src: iSassi.src,
    alt: "Женщина сидит на светлом модульном диване I Sassi на сером студийном фоне",
    caption: "I Sassi · Calia Italia",
  },
  featuredSourceIds: [],
  metadata: {
    title: "Calia Italia — итальянские диваны и кресла | Room Design",
    description: "Calia Italia — фабрика из Матеры, с 1965 года создающая мягкую мебель. История бренда и его дизайнеров.",
  },
  aboutHeadline: "Calia Italia. Мягкая мебель из Матеры",
  aboutText: [
    "В Матере, на юге Италии, дома старых кварталов Сасси словно продолжают скалу: ступени, стены и своды вырастают из одного камня. Для Calia Italia это не просто пейзаж за окном. В коллекции I Sassi флорентийская Bunker Studio перевела его на язык мягкой мебели: округлые модули складываются в свободные композиции и меняют очертания в зависимости от того, как соединены.",
    "История фабрики началась в 1965 году. Её основатель Либорио Винченцо Калиа освоил столярное ремесло ещё до того, как занялся мягкой мебелью. Это хорошая точка отсчёта для понимания бренда: у дивана есть видимый силуэт и невидимая конструкция. Calia Italia интересует их связь — то, как замысел дизайнера, опора и мягкие объёмы вместе определяют ощущение от посадки.",
    "В истории фабрики хорошо виден разговор двух поколений. В 1984 году Либорио спроектировал диван Magic. К шестидесятилетию Calia Italia его сын, архитектор и креативный директор Саверио Калиа, представил Choco Magic. Он сохранил задуманное отцом ощущение от посадки, но изменил силуэт: в подлокотнике теперь угадывается форма итальянской конфеты джандуйотто.",
    "Свой взгляд на итальянский дизайн фабрика показывает и через совсем разные масштабы: от камерного кресла Hotel с округлой спинкой и мотивами ар-деко до модульных композиций I Sassi, где мебель задаёт рисунок всей комнаты. В 2022 году Calia Italia получила статус исторической марки национального значения в Италии.",
  ],
  aboutImage: chocoMagicPhoto,
  aboutGallery: [
    chocoMagicPhoto,
    {
      src: iSassiExhibition.src,
      alt: "Композиция из коричневых модулей I Sassi на светлом круглом ковре на стенде Calia Italia",
      title: "I Sassi на выставке",
    },
    {
      src: hotelExhibition.src,
      alt: "Коричневое кресло Hotel с округлой спинкой на выставке",
      title: "Кресло Hotel",
    },
    {
      src: normanInterior.src,
      alt: "Светлое кресло Norman с металлическим каркасом на фоне стены с молдингами",
      title: "Кресло Norman",
    },
    {
      src: ustrozzTextiles.src,
      alt: "Пуф U’Strozz из сложенных слоями разноцветных отрезков ткани",
      title: "Пуф U’Strozz",
    },
  ],
  facts: [
    { value: "1965", label: "год основания" },
    { value: "Матера", label: "Базиликата, Италия" },
  ],
  gallery: [],
  resourcesTitle: "Материалы фабрики",
  resources: [
    {
      title: "История Calia Italia",
      description: "От столярной мастерской Либорио Винченцо Калиа до фабрики мягкой мебели в Матере.",
      href: `${website}/en/about-us/`,
    },
    {
      title: "Каталоги Calia Italia",
      description: "Фабричные каталоги и материалы о коллекциях мягкой мебели.",
      href: `${website}/en/catalogs/`,
    },
    {
      title: "Материалы для прессы",
      description: "Профиль компании и исторические материалы Calia Italia.",
      href: `${website}/en/institutional-materials/`,
    },
  ],
};
