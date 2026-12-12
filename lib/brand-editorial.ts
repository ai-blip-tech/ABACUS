import type { FurnitureCatalogProduct } from "./furniture-catalog";
import approvedPhotos from "./brand-editorial-photos.json";

const photos: Readonly<Record<string, string>> = approvedPhotos;
export const brandFeedPageSize = 9;
const approvedPhotosOnly = new Set(["LEVE HOME", "NORR CARPETS", "SEYVAA PARIS"]);

export function brandEditorialImage(product: FurnitureCatalogProduct) {
  const productKey = product.brand === "FUGA" ? `fuga:${product.article}` : `${product.source}:${product.sourceId}`;
  if (photos[productKey]) return photos[productKey];
  if (approvedPhotosOnly.has(product.brand.toUpperCase())) return undefined;
  return product.images.find(image =>
    /^https:\/\/(?:norrmobler\.ru|levehome\.ru)\/upload\/pic\/[^/]+\/interior\/[^/]+\.(?:webp|jpe?g|png)$/i.test(image));
}

type FeedEntry = {
  product: FurnitureCatalogProduct;
  image?: string;
  editorialImage?: string;
};

function fillUnusedEditorialSlots(feed: FeedEntry[], firstSlot: number, shown: Set<string>) {
  const unused = new Map<string, FeedEntry>();
  for (const entry of feed) {
    const { image } = entry;
    if (image?.startsWith("/") && !shown.has(image) && !unused.has(image)) unused.set(image, entry);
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
  const feed: FeedEntry[] = products.map(product => ({ product, image: brandEditorialImage(product) }));
  const shown = new Set<string>();
  const moria = preserveSort ? -1 : feed.findIndex(({ product }) => product.brand === "FUGA" && product.article === "FUG00051");
  const last = feed.length - 1;
  const firstSlot = Math.min(brandFeedPageSize - 1, last);
  if (firstSlot < 0) return feed;
  for (let slot = firstSlot; slot <= last; slot += brandFeedPageSize) {
    // Keep an explicit sort intact. The featured item can move within the default selection.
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
  return preserveSort ? feed : fillUnusedEditorialSlots(feed, firstSlot, shown);
}
