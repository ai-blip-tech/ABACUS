// A product selection belongs to the current tab. Only its small navigation record is stored in session storage.
import { isRoomId, readRoomRecord, writeRoomRecord } from "./project-store.mjs";

const key = id => `room-design-layout-picker:${id}`;

export function startLayoutPicker(source, mode) {
  const id = crypto.randomUUID();
  const returnUrl = new URL(location.href);
  if (mode === "layout") returnUrl.searchParams.set("mode", "layout");
  else returnUrl.searchParams.delete("mode");
  returnUrl.searchParams.delete("layoutPick");
  sessionStorage.setItem(key(id), JSON.stringify({
    returnTo: returnUrl.pathname + returnUrl.search + returnUrl.hash,
    source,
  }));
  return `/${source === "favorites" ? "favorites" : "catalog"}?layoutPicker=${id}`;
}

export function readLayoutPicker(id) {
  if (!isRoomId(id)) return null;
  try {
    const value = JSON.parse(sessionStorage.getItem(key(id)) || "null");
    if (typeof value?.returnTo !== "string") return null;
    const url = new URL(value.returnTo, location.origin);
    const [room, transfer, extra] = url.hash.slice(1).split("/");
    if (url.origin !== location.origin || url.pathname !== "/in-my-room/index.html"
      || extra || !isRoomId(room) || !isRoomId(transfer)) return null;
    return {
      returnTo: url.pathname + url.search + url.hash,
      mode: url.searchParams.get("mode") === "layout" ? "layout" : "photo",
      source: value.source === "favorites" ? "favorites" : "catalog",
    };
  } catch {
    return null;
  }
}

export async function returnLayoutProduct(id, selection, source) {
  const picker = readLayoutPicker(id);
  if (!picker) return false;
  await writeRoomRecord(key(id), { selection, source: source ?? picker.source });
  const url = new URL(picker.returnTo, location.origin);
  url.searchParams.set("layoutPick", id);
  location.replace(url.href);
  return true;
}

export async function takeLayoutProduct(id, roomId, transferId) {
  const picker = readLayoutPicker(id);
  if (!picker || new URL(picker.returnTo, location.origin).hash !== `#${roomId}/${transferId}`) return null;
  const pick = await readRoomRecord(key(id));
  if (!pick) return null;
  return { selection: pick.selection ?? pick, mode: picker.mode, source: pick.source ?? picker.source };
}

export async function clearLayoutPicker(id) {
  sessionStorage.removeItem(key(id));
  await writeRoomRecord(key(id), undefined);
}
