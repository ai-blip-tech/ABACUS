import { isRoomId } from "../public/in-my-room/project-store.mjs";

export function catalogTryOnHref({ source, id, variant, finishes, room }: {
  source: string;
  id: string;
  variant?: string;
  finishes?: string;
  room?: string;
}) {
  const query = new URLSearchParams({ source, product: id });
  if (variant) query.set("variant", variant);
  if (finishes && source === "saloni") {
    const fabric = new URLSearchParams(finishes).get("fabric");
    if (fabric) query.set("fabric", fabric);
  } else if (finishes) {
    query.set("finishes", finishes);
  }
  return `/in-my-room/index.html?${query}${isRoomId(room) ? `#${room}` : ""}`;
}
