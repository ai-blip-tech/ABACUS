import { catalogProductReturnUrl } from "./catalog.mjs";
import { listRoomRecords, readRoomRecord, writeRoomRecord } from "./project-store.mjs";

const productPrefix = roomId => `room-products:${roomId}:`;
const legacyKey = roomId => `room-product-history-import:${roomId}`;

function catalogProductKey(value) {
  if (!value) return;
  try {
    const url = catalogProductReturnUrl(value);
    url.searchParams.sort();
    return url.pathname + url.search;
  } catch {
    return undefined;
  }
}

function historyProduct(name, productPage, thumbnail, selectedAt = 0) {
  const href = catalogProductKey(productPage);
  if (!href || typeof name !== "string" || !name.trim()) return;
  const fallbackThumbnail = "/favorites/specification/item?" + new URLSearchParams({ href, photo: "1" });
  const image = typeof thumbnail === "string" && /^\/(?!\/)/.test(thumbnail) ? thumbnail : fallbackThumbnail;
  return { href, name, thumbnail: image, selectedAt };
}

export async function importRoomProductHistory(roomId, room, initialProductPage) {
  const key = legacyKey(roomId);
  if (await readRoomRecord(key)) return;

  const initialProduct = catalogProductKey(initialProductPage);
  const previous = new Map();
  function include(name, href, thumbnail, excludeInitial = true) {
    const item = historyProduct(name, href, thumbnail);
    if (item && (!excludeInitial || item.href !== initialProduct) && !previous.has(item.href)) {
      previous.set(item.href, item);
    }
  }

  const photo = room.photoSelection;
  if (photo) include(photo.product?.name, photo.productPage, photo.thumbnail, false);
  for (const item of room.layout?.items ?? []) include(item.name, item.reference?.key);
  for (const entry of room.history ?? []) {
    for (const item of entry.items ?? []) include(item.name, item.productKey);
  }
  await writeRoomRecord(key, [...previous.values()]);
}

export async function rememberRoomProduct(roomId, selection) {
  const item = historyProduct(selection.product?.name, selection.productPage, selection.thumbnail, Date.now());
  if (item) await writeRoomRecord(productPrefix(roomId) + item.href, item);
}

export async function readRoomProductHistory(roomId) {
  const [imported, selected] = await Promise.all([
    readRoomRecord(legacyKey(roomId)), listRoomRecords(productPrefix(roomId)),
  ]);
  const entries = new Map([...(imported ?? []), ...selected].map(item => [item.href, item]));
  return [...entries.values()].sort((a, b) => b.selectedAt - a.selectedAt);
}
