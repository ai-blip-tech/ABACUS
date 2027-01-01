import { regionalBrowserOriginAllowed } from "@/lib/regional-account-origins";
import { ensureStore, sessionCookie, tenantForRequest } from "@/lib/auth";
import { exchangeRegionalTicket, inspectRegionalToken, provisionRegionalIdentity, regionalSessionPrefix } from "@/lib/regional-account-client";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const siteOrigin = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SITE;
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (!siteOrigin || !process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN) return new Response(null, { status: 404, headers });
  if (!regionalBrowserOriginAllowed(request.headers.get("origin"), siteOrigin)) return new Response(null, { status: 403, headers });
  const body = await request.json().catch(() => null);
  if (typeof body?.ticket !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(body.ticket)) {
    return Response.json({ error: "Сеанс недействителен." }, { status: 401, headers });
  }
  const token = await exchangeRegionalTicket(body.ticket);
  const identity = token && await inspectRegionalToken(token);
  if (!token || !identity) return Response.json({ error: "Войдите ещё раз." }, { status: 401, headers });
  await ensureStore();
  const tenant = await tenantForRequest(request);
  if (tenant.slug !== "roomdesign" || !await provisionRegionalIdentity(identity, tenant.id)) {
    return Response.json({ error: "Не удалось открыть аккаунт." }, { status: 403, headers });
  }
  headers.set("Set-Cookie", sessionCookie(regionalSessionPrefix + token));
  return Response.json({ ok: true }, { headers });
}
