import { deleteRoomRecord, isRoomId, listRoomRecords, writeRoomRecord } from "./project-store.mjs";

const prefix = "favorite-render:";
const changed = "roomdesign:render-favorites";
let channel;

/** @typedef {{id: string, source: string, label: string, mode: "photo" | "layout", created: string, savedAt: number}} FavoriteRender */

function openChannel() {
  if (typeof BroadcastChannel === "function") channel ??= new BroadcastChannel(changed);
  return channel;
}

function notify() {
  window.dispatchEvent(new Event(changed));
  openChannel()?.postMessage(null);
}

export function watchRenderFavorites(refresh) {
  const broadcast = openChannel();
  broadcast?.addEventListener("message", refresh);
  for (const event of [changed, "pageshow", "focus"]) window.addEventListener(event, refresh);
  return () => {
    broadcast?.removeEventListener("message", refresh);
    for (const event of [changed, "pageshow", "focus"]) window.removeEventListener(event, refresh);
  };
}

export async function readFavoriteRenderIds() {
  const keys = await listRoomRecords(prefix, true);
  return keys.map(key => key.slice(prefix.length));
}

/** @returns {Promise<FavoriteRender[]>} */
export async function readFavoriteRenders() {
  const entries = await listRoomRecords(prefix);
  return entries.sort((first, second) => second.savedAt - first.savedAt);
}

export async function saveFavoriteRender(entry) {
  if (!isRoomId(entry.id)) throw new Error("Invalid render id");
  const { id, source, label, created } = entry;
  await writeRoomRecord(prefix + id, { id, source, label, created, mode: entry.mode === "layout" ? "layout" : "photo", savedAt: Date.now() });
  notify();
}

export async function removeFavoriteRender(id) {
  if (!isRoomId(id)) throw new Error("Invalid render id");
  await deleteRoomRecord(prefix + id);
  notify();
}
