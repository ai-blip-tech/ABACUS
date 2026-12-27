import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { normalizeCatalogText, publicBrandSlug } from "./public-catalog";
import { publicProductCollection } from "./public-product-collection";
import photoIndex from "./ceramic-factory-photo-index.json";

type FactoryPhoto = { src: string; label?: string };
type Gallery = { name: string; source: string; photos: FactoryPhoto[] };
const galleries: Readonly<Record<string, Gallery | undefined>> = photoIndex;

const isInterior = (src: string) => /\/interior\//i.test(src);

export function ceramicProductPhotos(product: FurnitureCatalogProduct) {
  const collection = publicProductCollection(product)?.name;
  const brand = publicBrandSlug(product.brand);
  const color = normalizeCatalogText(product.parameters.find(field => field.name === "Цвет на фабрике")?.value ?? "");
  const catalogPhotos = [...new Set([product.image, ...product.images].filter(Boolean))];
  const productPhotos = catalogPhotos.filter(src => !isInterior(src));
  const primary = productPhotos.length ? productPhotos : catalogPhotos.slice(0, 1);

  const collectionKey = normalizeCatalogText(collection ?? "");
  const galleryKey = brand === "ascale" && color ? collectionKey.replace(/ as$/, "") + " " + color : collectionKey;
  const gallery = galleries[brand + "/" + galleryKey];
  const matchesColor = ({ label }: FactoryPhoto) => Boolean(color && label &&
    (" " + normalizeCatalogText(label).replace(/\bgrey\b/g, "gray") + " ").includes(" " + color.replace(/\bgrey\b/g, "gray") + " "));
  const official = (gallery?.photos ?? []).slice().sort((a, b) => Number(matchesColor(b)) - Number(matchesColor(a)));
  const interiors = [...new Set([...official.map(photo => photo.src), ...catalogPhotos.filter(isInterior)])]
    .filter(src => !primary.includes(src));

  return { primary, interiors, collection: gallery?.name ?? collection, source: gallery?.source };
}
