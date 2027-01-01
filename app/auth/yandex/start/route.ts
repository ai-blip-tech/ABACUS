import { randomBytes } from "node:crypto";

export const runtime = "nodejs";
const site = "https://roomdesign.com.ru";
const authority = "https://accounts.roomdesign.com.ru";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== site ||
      process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SITE !== site ||
      process.env.NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN !== authority)
    return new Response(null, { status: 403 });
  const form = await request.formData();
  if (form.get("kind") !== "private") return new Response(null, { status: 403 });
  const state = randomBytes(32).toString("base64url");
  const location = authority + "/api/auth/yandex/start?" + new URLSearchParams({ state, kind: "private" });
  return new Response(null, { status: 303, headers: {
    Location: location, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
    "Set-Cookie": `__Host-rd_yandex_site=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
  } });
}
