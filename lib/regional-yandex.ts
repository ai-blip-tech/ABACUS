import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isIP } from "node:net";
import { createSession, ensureStore, normalizeEmail, register, tenantForRequest, verifyPasswordLogin } from "./auth.ts";
import { database } from "./server-runtime.ts";
import { allowRegionalAttempt, ensureRegionalAccountStore, issueRegionalSiteTicket, regionalTokenPattern } from "./regional-account-store.ts";

const origin = "https://accounts.roomdesign.com.ru";
const site = "https://roomdesign.com.ru";
const prefix = "/api/auth/yandex";
const flowCookie = "__Host-rd_yandex_oauth";
const personalCookie = "__Host-rd_regional_account";
const maxAge = 600;
const secret = () => randomBytes(32).toString("base64url");
const digest = (value: string) => createHash("sha256").update(value).digest("base64url");
const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const cookies = (request: Request, name: string) => request.headers.get("cookie")?.split(";").map(part => part.trim())
  .find(part => part.startsWith(name + "="))?.slice(name.length + 1) || "";
const setCookie = (name: string, value: string, max: number) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${max}`;
const headers = () => new Headers({
  "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
});
type Profile = { subject: string; email: string; first: string; last: string };
type Flow = { expires: number; siteState: string; state: string; verifier: string; profile?: Profile };
const flows = new Map<string, Flow>();

function configuration() {
  if (process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_AUTHORITY !== "1" ||
      process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SITE !== site ||
      process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_PUBLIC_ORIGIN !== origin) return null;
  const dir = process.env.CREDENTIALS_DIRECTORY;
  const privacy = process.env.ROOM_DESIGN_REGIONAL_PRIVACY_VERSION;
  const offer = process.env.ROOM_DESIGN_REGIONAL_OFFER_VERSION;
  if (!dir || !privacy || !offer) return null;
  try {
    const id = readFileSync(join(dir, "yandex-client-id"), "utf8").trim();
    const key = readFileSync(join(dir, "yandex-client-secret"), "utf8").trim();
    return /^[a-z0-9_-]{8,256}$/i.test(id) && /^[!-~]{8,512}$/.test(key) ? { id, key, privacy, offer } : null;
  } catch { return null; }
}

function redirect(location: string, responseHeaders = headers()) {
  responseHeaders.set("Location", location);
  return new Response(null, { status: 303, headers: responseHeaders });
}

function page(title: string, body: string, status = 200) {
  const responseHeaders = headers();
  responseHeaders.set("Content-Type", "text/html; charset=utf-8");
  return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · Room Design</title><body><main><h1>${title}</h1>${body}</main></body></html>`, { status, headers: responseHeaders });
}

function failure(message = "Не удалось войти через Яндекс ID. Попробуйте ещё раз.", status = 400) {
  return page("Вход через Яндекс ID", `<p>${message}</p><a href="${site}/?auth=login">Вернуться ко входу</a>`, status);
}

async function providerProfile(id: string, key: string, code: string, verifier: string): Promise<Profile> {
  const response = await fetch("https://oauth.yandex.ru/token", {
    method: "POST", headers: { Authorization: "Basic " + Buffer.from(id + ":" + key).toString("base64") },
    body: new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: origin + prefix + "/callback" }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Yandex token");
  const { access_token: token } = await response.json();
  if (typeof token !== "string" || !token) throw new Error("Yandex token");
  const info = await fetch("https://login.yandex.ru/info?format=json", {
    headers: { Authorization: "OAuth " + token }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  });
  if (!info.ok) throw new Error("Yandex profile");
  const profile = await info.json();
  const email = typeof profile.default_email === "string" ? normalizeEmail(profile.default_email) : "";
  if (profile.client_id !== id || typeof profile.id !== "string" || !/^[0-9]{1,64}$/.test(profile.id) ||
      email.length > 254 || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Yandex identity");
  const name = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 80) : "";
  return { subject: profile.id, email, first: name(profile.first_name), last: name(profile.last_name) };
}

function boundAccount(subject: string) {
  return database.prepare(`SELECT users.id, users.global_role, regional_accounts.kind FROM auth_identities
    JOIN users ON users.id = auth_identities.user_id
    LEFT JOIN regional_accounts ON regional_accounts.user_id = users.id
    WHERE provider = 'yandex' AND provider_user_id = ?`).bind(subject)
    .first<{ id: string; global_role: string; kind: string | null }>();
}

async function issue(userId: string, state: string) {
  const tenant = await tenantForRequest(new Request(site));
  if (tenant.slug !== "roomdesign") return failure();
  const session = await createSession({ id: userId, tenantId: tenant.id });
  const ticket = issueRegionalSiteTicket(session);
  if (!ticket) return failure();
  const responseHeaders = headers();
  responseHeaders.append("Set-Cookie", setCookie(personalCookie, session, 14 * 86400));
  responseHeaders.append("Set-Cookie", setCookie(flowCookie, "", 0));
  responseHeaders.append("Set-Cookie", setCookie("__Host-rd_regional_group", "", 0));
  return redirect(site + "/auth/yandex#" + new URLSearchParams({ ticket, state }), responseHeaders);
}

async function finishForm(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) throw new Error("Invalid form");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Invalid form");
  const decoder = new TextDecoder();
  let body = "";
  let size = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > 8192) { await reader.cancel(); throw new Error("Invalid form"); }
    body += decoder.decode(chunk.value, { stream: true });
  }
  return new URLSearchParams(body + decoder.decode());
}

export async function regionalYandex(request: Request, step: string) {
  if (step === "status") {
    const responseHeaders = headers();
    const source = request.headers.get("origin");
    if (source !== site && source !== "https://www.roomdesign.com.ru") return new Response(null, { status: 403, headers: responseHeaders });
    responseHeaders.set("Access-Control-Allow-Origin", source);
    responseHeaders.set("Vary", "Origin");
    return Response.json({ enabled: !!configuration() }, { headers: responseHeaders });
  }
  const config = configuration();
  if (!config) return failure("Вход через Яндекс ID пока недоступен.", 503);
  const url = new URL(request.url);
  const time = Date.now();
  for (const [id, flow] of flows) if (flow.expires <= time) flows.delete(id);
  const previous = digest(cookies(request, flowCookie));
  const flow = flows.get(previous);
  try {
    await ensureStore();
    await ensureRegionalAccountStore();
    if (step === "start" && request.method === "GET") {
      const siteState = url.searchParams.get("state") || "";
      if (!regionalTokenPattern.test(siteState) || url.searchParams.get("kind") !== "private") return failure();
      const address = request.headers.get("x-real-ip") || "";
      if (flows.size >= 1024 || !allowRegionalAttempt("yandex-start", isIP(address) ? address : "unknown", siteState)) return failure("Повторите попытку позже.", 429);
      const browser = secret(), state = secret(), verifier = secret();
      flows.delete(previous);
      flows.set(digest(browser), { expires: time + maxAge * 1000, siteState, state, verifier });
      const authorize = new URL("https://oauth.yandex.ru/authorize");
      authorize.search = new URLSearchParams({ response_type: "code", client_id: config.id, redirect_uri: origin + prefix + "/callback",
        scope: "login:email login:info", state, code_challenge: digest(verifier), code_challenge_method: "S256" }).toString();
      const responseHeaders = headers();
      responseHeaders.set("Set-Cookie", setCookie(flowCookie, browser, maxAge));
      return redirect(authorize.href, responseHeaders);
    }
    if (!flow || flows.get(previous) !== flow) return failure("Сеанс входа истёк. Начните вход заново.");
    if (step === "callback" && request.method === "GET") {
      const code = url.searchParams.get("code") || "";
      if (flow.profile || url.searchParams.get("state") !== flow.state) return failure();
      flows.delete(previous);
      if (!code || code.length > 2048 || url.searchParams.has("error")) return failure("Вход через Яндекс ID отменён.");
      const profile = await providerProfile(config.id, config.key, code, flow.verifier);
      const bound = await boundAccount(profile.subject);
      if (bound) return bound.kind === "private" && bound.global_role === "user" ? issue(bound.id, flow.siteState) : failure("Вход через Яндекс ID доступен только частным лицам.", 403);
      flows.set(previous, { ...flow, expires: Date.now() + maxAge * 1000, verifier: "", profile });
      return redirect(origin + prefix + "/finish");
    }
    if (step !== "finish" || !flow.profile) return failure();
    const profile = flow.profile;
    const existing = await database.prepare(`SELECT users.id, users.global_role, regional_accounts.kind
      FROM users LEFT JOIN regional_accounts ON regional_accounts.user_id = users.id WHERE users.email = ?`).bind(profile.email)
      .first<{ id: string; global_role: string; kind: string | null }>();
    if (existing && (existing.kind !== "private" || existing.global_role !== "user")) {
      flows.delete(previous);
      return failure("Вход через Яндекс ID доступен только частным лицам.", 403);
    }
    if (request.method === "GET") {
      const body = existing
        ? '<p>Чтобы привязать Яндекс ID к вашему аккаунту, подтвердите пароль Room Design.</p><p><label>Пароль Room Design <input type="password" name="password" autocomplete="current-password" required maxlength="1024"></label></p>'
        : `<p><label>Имя <input name="first" value="${escape(profile.first)}" autocomplete="given-name" maxlength="80" required></label></p>
           <p><label>Фамилия <input name="last" value="${escape(profile.last)}" autocomplete="family-name" maxlength="80" required></label></p>
           <p><label><input type="checkbox" name="privacy" required> Принимаю <a href="${site}/pricing?document=privacy#privacy" target="_blank" rel="noopener">политику конфиденциальности</a></label></p>
           <p><label><input type="checkbox" name="offer" required> Принимаю <a href="${site}/pricing?document=offer#offer" target="_blank" rel="noopener">публичную оферту</a></label></p>
           <p><label><input type="checkbox" name="marketing"> Согласен получать информационно-рекламную рассылку Room Design</label></p>`;
      const title = existing ? "Привязка Яндекс ID" : "Создать личный аккаунт";
      return page(title, `<form method="post" action="${prefix}/finish">${body}<button>${existing ? "Привязать и войти" : "Создать аккаунт"}</button></form>`);
    }
    if (request.method !== "POST" || request.headers.get("origin") !== origin) return failure();
    const values = await finishForm(request);
    if (flows.get(previous) !== flow || flow.expires <= Date.now()) return failure();
    flows.delete(previous);
    if (existing) {
      const address = request.headers.get("x-real-ip") || "";
      if (!allowRegionalAttempt("yandex-link", isIP(address) ? address : "unknown", profile.email)) return failure("Повторите попытку позже.", 429);
      const password = values.get("password") || "";
      if (!password || password.length > 1024) return failure();
      const { user, verifiedHash } = await verifyPasswordLogin(new Request(site), profile.email, password);
      if (user.id !== existing.id || user.role !== "user") return failure();
      const now = new Date().toISOString();
      const result = await database.prepare(`INSERT INTO auth_identities (id, user_id, provider, provider_user_id, created_at, updated_at)
        SELECT ?, users.id, 'yandex', ?, ?, ? FROM users JOIN regional_accounts ON regional_accounts.user_id = users.id
        WHERE users.id = ? AND users.global_role = 'user' AND users.password_hash = ? AND regional_accounts.kind = 'private'`)
        .bind(crypto.randomUUID(), profile.subject, now, now, user.id, verifiedHash).run();
      return result.meta.changes ? issue(user.id, flow.siteState) : failure();
    }
    const first = values.get("first")?.trim(), last = values.get("last")?.trim();
    if (!first || !last || first.length > 80 || last.length > 80 || !values.has("privacy") || !values.has("offer"))
      return failure("Укажите имя и фамилию и примите обязательные условия.");
    const user = await register(new Request(site), profile.email, secret(), { firstName: first, lastName: last }, {
      kind: "private", companyName: "", privacyVersion: config.privacy, offerVersion: config.offer,
      marketingConsent: values.has("marketing"), yandexSubject: profile.subject,
    });
    return issue(user.id, flow.siteState);
  } catch { return failure(); }
}
