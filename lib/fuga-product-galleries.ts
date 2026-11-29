import type { FurnitureCatalogProduct } from "./furniture-catalog";

// Curated from the manufacturer's product galleries and keyed by the partner SKU.
// The manufacturer can photograph a different finish of the same model.
const galleries: ReadonlyArray<{ slug: string; articles: string[]; photos: number[] }> = [
  { slug: "4x-coffee-table", articles: ["FUG00218"], photos: [1, 2, 3, 4, 5] },
  { slug: "ada-dresser", articles: ["FUG00103"], photos: [1, 2, 3] },
  { slug: "alfred-coat-hanger", articles: ["FUG00039"], photos: [1, 2, 3] },
  { slug: "alfred-make-up-table", articles: ["FUG00358"], photos: [1, 2, 3, 5] },
  { slug: "artus-c-nesting-table", articles: ["FUG00194"], photos: [1, 2, 3] },
  { slug: "baron-bar-cabinet", articles: ["FUG00005"], photos: [1, 2, 3, 4, 6] },
  { slug: "breda-dining-table", articles: ["FUG00173"], photos: [1, 2, 3, 4, 5] },
  { slug: "carya-c-coffee-table", articles: ["FUG00204"], photos: [1, 2, 3, 4] },
  { slug: "elabor-coffee-table", articles: ["FUG00187"], photos: [1, 2, 3, 4, 6] },
  { slug: "elabor-side-table", articles: ["FUG00188"], photos: [1, 2, 3] },
  { slug: "grando-console-table", articles: ["FUG00074"], photos: [1, 2, 3, 4] },
  { slug: "grando-dining-table", articles: ["FUG00177"], photos: [2, 3] },
  { slug: "hermes-side-table", articles: ["FUG00050", "FUG00011", "FUG00312", "FUG00313"], photos: [1, 2, 3] },
  { slug: "kroma-nesting-side-table", articles: ["FUG00033"], photos: [1, 2, 3, 4] },
  { slug: "lav-dresser", articles: ["FUG00114"], photos: [1, 2, 3, 4, 5] },
  { slug: "lav-nightstand", articles: ["FUG00100"], photos: [1, 2, 3, 4] },
  { slug: "librum-bookcase", articles: ["FUG00026"], photos: [1, 2, 3] },
  { slug: "lima-bookshelf", articles: ["FUG00133"], photos: [1, 2, 3, 4] },
  { slug: "lins-dresser", articles: ["FUG00058"], photos: [1, 2, 3, 4] },
  { slug: "loft-center-table", articles: ["FUG00219"], photos: [1, 2, 3, 4, 5, 8] },
  { slug: "loft-puff", articles: ["FUG00125"], photos: [1, 2, 3] },
  { slug: "melra-coffee-table", articles: ["FUG00213"], photos: [1, 2, 3, 4] },
  { slug: "mentor-work-desk", articles: ["FUG00060"], photos: [4, 1, 2, 3] },
  { slug: "merlin-center-table", articles: ["FUG00212"], photos: [1, 2, 3, 4] },
  { slug: "mest-bar-stool", articles: ["FUG00012"], photos: [1, 2, 3] },
  { slug: "mest-coffee-table", articles: ["FUG00205"], photos: [1, 2, 4, 5, 6, 8] },
  { slug: "mest-dresser", articles: ["FUG00038", "FUG00262"], photos: [1, 2, 3, 5, 6, 8] },
  { slug: "mest-nightstand-with-base", articles: ["FUG00088"], photos: [1, 2, 3, 4] },
  { slug: "mest-tall-dresser", articles: ["FUG00106", "FUG00263"], photos: [1, 2, 3, 4] },
  { slug: "mest-tall-sideboard", articles: ["FUG00081"], photos: [1, 2, 5, 3, 4, 6, 7] },
  { slug: "mikel-armchair", articles: ["FUG00016"], photos: [1, 2, 5, 3, 4, 6] },
  { slug: "miro-table", articles: ["FUG00181"], photos: [1, 2, 3, 4] },
  { slug: "miro-tall-dresser", articles: ["FUG00104"], photos: [1, 2, 3, 4] },
  { slug: "moria-side-table", articles: ["FUG00054"], photos: [1, 2, 3] },
  { slug: "napa-side-table", articles: ["FUG00196"], photos: [1, 2, 3] },
  { slug: "news-center-table", articles: ["FUG00211", "FUG00047"], photos: [1, 2, 3, 4] },
  { slug: "news-side-table", articles: ["FUG00223"], photos: [1, 2, 3] },
  { slug: "norden-armchair", articles: ["FUG00032"], photos: [3, 2, 1] },
  { slug: "norm-dresser", articles: ["FUG00101"], photos: [1, 2, 3, 4] },
  { slug: "persona-bar-cabinet", articles: ["FUG00006"], photos: [1, 2, 4, 6, 7] },
  { slug: "persona-bookcase", articles: ["FUG00034", "FUG00288"], photos: [1, 2, 3] },
  { slug: "persona-showcase", articles: ["FUG00007"], photos: [1, 2, 3, 5] },
  { slug: "pia-dresser", articles: ["FUG00109"], photos: [1, 2, 3, 4] },
  { slug: "pia-nightstand", articles: ["FUG00098"], photos: [1, 2] },
  { slug: "pura-bar-stool", articles: ["FUG00131"], photos: [1, 2, 3, 4] },
  { slug: "pura-coffee-table", articles: ["FUG00201"], photos: [1, 2, 3, 4] },
  { slug: "pura-dresser", articles: ["FUG00083"], photos: [1, 4, 2, 3] },
  { slug: "pura-side-table", articles: ["FUG00199"], photos: [1, 2, 3] },
  { slug: "rebel-dresser", articles: ["FUG00105"], photos: [1, 2, 3] },
  { slug: "reji-chair", articles: ["FUG00065"], photos: [1, 2] },
  { slug: "salt-nightstand", articles: ["FUG00295"], photos: [1, 2, 3, 4] },
  { slug: "veta-c-nesting-table", articles: ["FUG00292"], photos: [1, 2, 3] },
  { slug: "vinca-c-coffee-table", articles: ["FUG00210"], photos: [2, 1, 3] },
];

const galleriesByArticle = new Map(galleries.flatMap(gallery =>
  gallery.articles.map(article => [article, gallery] as const),
));

export function fugaProductGallery(product: Pick<FurnitureCatalogProduct, "source" | "brand" | "article">) {
  if (product.source !== "norrmobler" || product.brand !== "FUGA") return null;
  const gallery = galleriesByArticle.get(product.article);
  if (!gallery) return null;

  return {
    source: `https://fugamobilya.com/en/product/${gallery.slug}`,
    images: gallery.photos.map(number => `/catalog-brand-photos/fuga/${gallery.slug}-${number}.webp`),
  };
}
