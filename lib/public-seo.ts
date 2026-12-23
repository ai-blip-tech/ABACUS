import type { Metadata } from "next";

export const publicOrigin = "https://roomdesign.com.ru";
export const noIndex = { index: false, follow: false };

export const homeDescription = "Подбирайте мебель, свет и отделочные материалы в Room Design. Примеряйте предметы на фото комнаты, создавайте планировки и визуализации интерьеров с ИИ.";
export const catalogDescription = "Подберите мебель и свет разных фабрик. Сравните модели по размерам, цене и наличию, откройте карточки с характеристиками и примерьте предметы в интерьере.";
export const porcelainDescription = "Выберите плитку и керамогранит для пола и стен. Сравните коллекции фабрик, форматы и поверхности в каталоге Room Design.";

export function shortDescription(text: string, limit = 170) {
  const clean = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return clean.length <= limit ? clean : clean.slice(0, limit - 1).replace(/\s+\S*$/, "").trimEnd() + "…";
}

export function publicPageMetadata({ path, title, description, image, imageAlt, robots }: {
  path: string;
  title: string;
  description: string;
  image?: string;
  imageAlt?: string;
  robots?: NonNullable<Metadata["robots"]>;
}): Metadata {
  const url = new URL(path, publicOrigin);
  const media = image && URL.canParse(image, publicOrigin) ? new URL(image, publicOrigin) : null;
  const cover = media && ["http:", "https:"].includes(media.protocol)
    ? { url: media.href, alt: imageAlt || title }
    : { url: publicOrigin + "/images/room-design/magazine/couture.webp", alt: "Интерьер Room Design" };
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: robots ?? { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: "Room Design",
      locale: "ru_RU",
      url,
      title,
      description,
      images: [cover],
    },
    twitter: { card: "summary_large_image", title, description, images: [cover] },
  };
}
