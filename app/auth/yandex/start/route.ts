import { randomBytes } from "node:crypto";
import { currentUser } from "../../../../lib/auth.ts";
import { regionalBrowserSession } from "../../../../lib/regional-cutover.ts";
import { yandexAddProof } from "../../../../lib/regional-yandex-add.ts";

export const runtime = "nodejs";
const site = "https://roomdesign.com.ru";
const authority = "https://accounts.roomdesign.com.ru";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== site ||
      process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SITE !== site ||
      process.env.NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN !== authority)
    return new Response(null, { status: 403 });
  const form = await request.formData();
  const kind = form.get("kind");
  if (kind !== "private" && kind !== "private-add") return new Response(null, { status: 403 });
  const state = randomBytes(32).toString("base64url");
  const params = new URLSearchParams({ state, kind });
  if (kind === "private-add") {
    const secret = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SECRET;
    if (!secret || secret.length < 32 || !regionalBrowserSession(request))
      return new Response(null, { status: 403 });
    const user = await currentUser(request);
    if (user?.role !== "user") return new Response(null, { status: 403 });
    const { expires, proof } = yandexAddProof(secret, user.id, state);
    params.set("expires", expires);
    params.set("proof", proof);
  }
  const location = authority + "/api/auth/yandex/start?" + params;
  return new Response(null, { status: 303, headers: {
    Location: location, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
    "Set-Cookie": `__Host-rd_yandex_site=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
  } });
}
