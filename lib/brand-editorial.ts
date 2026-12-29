import type { FurnitureCatalogProduct } from "./furniture-catalog";
import ceramicPhotos from "./ceramic-editorial-photos.json" with { type: "json" };
import { isCeramicBrand } from "./ceramic-brands.ts";
import { publicBrandSlug } from "./public-catalog.ts";
import cattelan from "./cattelan-italia-products.json" with { type: "json" };
import approvedPhotos from "./brand-editorial-photos.json" with { type: "json" };

type EditorialPhoto = { image: string; positionY?: number };
const photos: Readonly<Record<string, string | EditorialPhoto>> = approvedPhotos;
const cattelanProducts: readonly { id: string; editorial?: string }[] = cattelan.products;
const cattelanPhotos = new Map(cattelanProducts.map(item => [item.id, item.editorial]));
const verifiedCeramicPhotos: Readonly<Record<string, string>> = ceramicPhotos;
export const brandFeedPageSize = 9;
const approvedPhotosOnly = new Set(["LEVE HOME", "BM HOME", "SEYVAA PARIS", "WENDELBO"]);

function brandEditorialPhoto(product: FurnitureCatalogProduct): EditorialPhoto | undefined {
  const productKey = product.brand === "FUGA" ? `fuga:${product.article}` : `${product.source}:${product.sourceId}`;
  if (isCeramicBrand(publicBrandSlug(product.brand))) {
    const photo = verifiedCeramicPhotos[productKey];
    return photo && product.images.includes(photo) ? { image: photo } : undefined;
  }
  if (product.source === "cattelan-italia") {
    const image = cattelanPhotos.get(product.sourceId);
    return image ? { image } : undefined;
  }
  const approved = photos[productKey];
  if (approved) return typeof approved === "string" ? { image: approved } : approved;
  if (approvedPhotosOnly.has(product.brand.toUpperCase())) return undefined;
  const image = product.images.find(image =>
    /^https:\/\/(?:norrmobler\.ru|levehome\.ru)\/upload\/pic\/[^/]+\/interior\/[^/]+\.(?:webp|jpe?g|png)$/i.test(image));
  return image ? { image } : undefined;
}

type FeedEntry = {
  product: FurnitureCatalogProduct;
  image?: string;
  positionY?: number;
  editorialImage?: string;
};

function fillUnusedEditorialSlots(feed: FeedEntry[], firstSlot: number, shown: Set<string>, verifiedRemote = false) {
  const unused = new Map<string, FeedEntry>();
  for (const entry of feed) {
    const { image } = entry;
    if (image && (verifiedRemote || image.startsWith("/")) && !shown.has(image) && !unused.has(image)) unused.set(image, entry);
  }
  if (!unused.size) return feed;

  // Approved photos clustered in earlier rows can supply later spreads.
  const candidates = unused.values();
  const additions = new Map<number, FeedEntry>();
  for (let slot = firstSlot; slot < feed.length; slot += brandFeedPageSize) {
    if (feed[slot].editorialImage) continue;
    const entry = candidates.next().value;
    if (!entry) break;
    additions.set(slot, entry);
  }
  if (!additions.size) return feed;

  const promoted = new Set(additions.values());
  const ordinary = feed.filter(entry => !entry.editorialImage && !promoted.has(entry)).values();
  return feed.map((entry, slot) => {
    const addition = additions.get(slot);
    if (addition) return { ...addition, editorialImage: addition.image };
    return entry.editorialImage ? entry : ordinary.next().value!;
  });
}

export function brandEditorialFeed(products: FurnitureCatalogProduct[], preserveSort: boolean) {
  const feed: FeedEntry[] = products.map(product => ({ product, ...brandEditorialPhoto(product) }));
  const shown = new Set<string>();
  const moria = preserveSort ? -1 : feed.findIndex(({ product }) => product.brand === "FUGA" && product.article === "FUG00051");
  const last = feed.length - 1;
  const ceramic = Boolean(products[0] && isCeramicBrand(publicBrandSlug(products[0].brand)));
  const keepEditorialSlots = ceramic || products[0]?.source === "cattelan-italia";
  const firstSlot = ceramic ? brandFeedPageSize - 1 : Math.min(brandFeedPageSize - 1, last);
  if (firstSlot < 0) return feed;
  for (let slot = firstSlot; slot <= last; slot += brandFeedPageSize) {
    // Keep an explicit sort intact. The featured item can move within the default selection.
    if (keepEditorialSlots && preserveSort) {
      const entry = feed[slot];
      if (entry.image && !shown.has(entry.image)) {
        entry.editorialImage = entry.image;
        shown.add(entry.image);
      }
      continue;
    }
    const start = preserveSort ? slot : Math.max(0, slot - brandFeedPageSize + 1);
    const available = ({ image }: FeedEntry, i: number) => i >= start && Boolean(image && !shown.has(image));
    const verified = preserveSort ? -1 : feed.findIndex((entry, i) => i <= slot && entry.image?.startsWith("/") && available(entry, i));
    const index = slot === firstSlot && moria >= 0 ? moria : verified >= 0 ? verified : feed.findIndex(available);
    const entry = feed[index];
    if (!entry?.image) break;
    entry.editorialImage = entry.image;
    shown.add(entry.image);
    if (preserveSort) {
      slot = index;
    } else if (index !== slot) {
      feed.splice(index, 1);
      feed.splice(slot, 0, entry);
    }
  }
  return preserveSort ? feed : fillUnusedEditorialSlots(feed, firstSlot, shown, ceramic);
}
