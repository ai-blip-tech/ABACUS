export type PublicBrandProfile = {
  slug: string;
  logo: string;
  officialUrl: string;
  officialAboutUrl: string;
  eyebrow: string;
  lead: string;
  story: string;
  highlights: Array<{value: string; label: string}>;
  designTitle: string;
  designText: string;
  images: string[];
};

const PUBLIC_BRAND_PROFILES: Record<string, PublicBrandProfile> = {
  fuga: {
    slug: "fuga",
    logo: "/catalog-brands/fuga.png",
    officialUrl: "https://fugamobilya.com/ru/",
    officialAboutUrl: "https://fugamobilya.com/ru/company/about-us",
    eyebrow: "Турецкая мебельная фабрика · с 1991 года",
    lead: "Современная мебель с выразительной пластикой, продуманными пропорциями и вниманием к материалам.",
    story:
      "FUGA развивает собственное производство в Коджаэли и выпускает мебель для жилых и общественных интерьеров. Фабрика сочетает серийное производство с ремесленным подходом, регулярно обновляет коллекции и работает с проектами в разных странах.",
    highlights: [
      {value: "30+", label: "лет в мебельной отрасли"},
      {value: "10 000+ м²", label: "производственный комплекс"},
      {value: "200+", label: "сотрудников"},
      {value: "50+", label: "новых дизайнов ежегодно"},
    ],
    designTitle: "Дизайн FUGA",
    designText:
      "В основе коллекций — современная эстетика, модульность и возможность собирать цельные интерьерные композиции. Официальный сайт не указывает авторство отдельных моделей, поэтому имена дизайнеров мы не приписываем без подтверждённого источника.",
    images: [
      "https://cdn.fugamobilya.com.tr/page_titles/our-story_first_image.jpg",
      "https://cdn.fugamobilya.com.tr/page_titles/our-story_second_image.jpg",
      "https://cdn.fugamobilya.com.tr/page_titles/our-story_third_image.jpg",
    ],
  },
};

export function publicBrandProfile(slug: string) {
  return PUBLIC_BRAND_PROFILES[slug.toLocaleLowerCase("ru-RU")];
}
