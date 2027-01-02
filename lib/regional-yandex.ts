import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isIP } from "node:net";
import { createSession, currentUser, ensureStore, normalizeEmail, register, tenantForRequest, verifyPasswordLogin } from "./auth.ts";
import { addRegionalBrowserAccount, regionalBrowserAccounts, regionalGroupCookieName } from "./regional-browser-accounts.ts";
import { yandexFailurePage, yandexFinishPage } from "./regional-yandex-page.ts";
import { verifyYandexAddProof } from "./regional-yandex-add.ts";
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
const cookies = (request: Request, name: string) => request.headers.get("cookie")?.split(";").map(part => part.trim())
  .find(part => part.startsWith(name + "="))?.slice(name.length + 1) || "";
const setCookie = (name: string, value: string, max: number) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${max}`;
const headers = () => new Headers({
  "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
});
type Profile = { subject: string; email: string; first: string; last: string };
type AddAccount = { activeId: string; sessionHash: string; groupHash: string };
type Flow = { expires: number; siteState: string; state: string; verifier: string; profile?: Profile; addAccount?: AddAccount };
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

function failure(message = "Не удалось войти через Яндекс ID. Попробуйте ещё раз.", status = 400, addAccount = false) {
  return yandexFailurePage(message, site + (addAccount ? "/account" : "/?auth=login"), status);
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

function browserCredentials(request: Request) {
  const active = cookies(request, personalCookie);
  const group = cookies(request, regionalGroupCookieName);
  return { active: regionalTokenPattern.test(active) ? active : "", group: regionalTokenPattern.test(group) ? group : "" };
}

async function activePrivateAccount(active: string) {
  if (!active) return null;
  const user = await currentUser(new Request(site, { headers: { Cookie: `room_session=${active}` } }));
  if (user?.role !== "user") return null;
  const account = await database.prepare("SELECT kind FROM regional_accounts WHERE user_id = ?")
    .bind(user.id).first<{ kind: string }>();
  return account?.kind === "private" ? user : null;
}

async function issue(userId: string, flow: Flow, request: Request) {
  const tenant = await tenantForRequest(new Request(site));
  if (tenant.slug !== "roomdesign") return failure();
  const session = await createSession({ id: userId, tenantId: tenant.id });
  const ticket = issueRegionalSiteTicket(session);
  if (!ticket) {
    await database.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(digest(session)).run();
    return failure(undefined, 400, !!flow.addAccount);
  }
  let group = "";
  if (flow.addAccount) {
    const credentials = browserCredentials(request);
    group = addRegionalBrowserAccount(credentials.active, credentials.group, session) || "";
    if (!group) {
      await database.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(digest(session)).run();
      return failure("Можно добавить один другой личный аккаунт.", 403);
    }
  }
  const responseHeaders = headers();
  responseHeaders.append("Set-Cookie", setCookie(personalCookie, session, 14 * 86400));
  responseHeaders.append("Set-Cookie", setCookie(flowCookie, "", 0));
  responseHeaders.append("Set-Cookie", setCookie(regionalGroupCookieName, group, group ? 14 * 86400 : 0));
  return redirect(site + "/auth/yandex#" + new URLSearchParams({ ticket, state: flow.siteState }), responseHeaders);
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
    const enabled = !!configuration();
    const secret = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SECRET;
    return Response.json({ enabled, ...(enabled && secret && secret.length >= 32 ? { addAccount: true } : {}) }, { headers: responseHeaders });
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
      const kind = url.searchParams.get("kind");
      if (!regionalTokenPattern.test(siteState) || (kind !== "private" && kind !== "private-add")) return failure();
      let addAccount: AddAccount | undefined;
      if (kind === "private-add") {
        const key = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SECRET;
        const { active, group } = browserCredentials(request);
        const user = await activePrivateAccount(active);
        if (!key || key.length < 32 || !user ||
            !verifyYandexAddProof(key, user.id, siteState, url.searchParams.get("expires") || "", url.searchParams.get("proof") || ""))
          return failure("Откройте личный кабинет и начните вход в другой аккаунт заново.", 403);
        if (regionalBrowserAccounts(active, group).length >= 2)
          return failure("Можно добавить один другой личный аккаунт.", 403);
        addAccount = { activeId: user.id, sessionHash: digest(active), groupHash: digest(group) };
      }
      const address = request.headers.get("x-real-ip") || "";
      if (flows.size >= 1024 || !allowRegionalAttempt("yandex-start", isIP(address) ? address : "unknown", siteState)) return failure("Повторите попытку позже.", 429);
      const browser = secret(), state = secret(), verifier = secret();
      flows.delete(previous);
      flows.set(digest(browser), { expires: time + maxAge * 1000, siteState, state, verifier, addAccount });
      const authorize = new URL("https://oauth.yandex.ru/authorize");
      authorize.search = new URLSearchParams({ response_type: "code", client_id: config.id, redirect_uri: origin + prefix + "/callback",
        scope: "login:email login:info", state, code_challenge: digest(verifier), code_challenge_method: "S256" }).toString();
      if (addAccount) authorize.searchParams.set("force_confirm", "yes");
      const responseHeaders = headers();
      responseHeaders.set("Set-Cookie", setCookie(flowCookie, browser, maxAge));
      return redirect(authorize.href, responseHeaders);
    }
    if (!flow || flows.get(previous) !== flow) return failure("Сеанс входа истёк. Начните вход заново.");
    if (flow.addAccount) {
      const { active, group } = browserCredentials(request);
      if (digest(active) !== flow.addAccount.sessionHash || digest(group) !== flow.addAccount.groupHash ||
          (await activePrivateAccount(active))?.id !== flow.addAccount.activeId ||
          regionalBrowserAccounts(active, group).length >= 2) {
        flows.delete(previous);
        return failure("Сеанс входа изменился. Откройте личный кабинет и начните вход заново.", 403);
      }
    }
    if (flows.get(previous) !== flow || flow.expires <= Date.now()) return failure();
    if (step === "callback" && request.method === "GET") {
      const code = url.searchParams.get("code") || "";
      if (flow.profile || url.searchParams.get("state") !== flow.state) return failure();
      flows.delete(previous);
      if (!code || code.length > 2048 || url.searchParams.has("error")) return failure("Вход через Яндекс ID отменён.");
      const profile = await providerProfile(config.id, config.key, code, flow.verifier);
      const bound = await boundAccount(profile.subject);
      if (bound) {
        if (bound.id === flow.addAccount?.activeId) return failure("Выберите другой аккаунт Яндекса.", 403);
        return bound.kind === "private" && bound.global_role === "user"
          ? await issue(bound.id, flow, request) : failure("Вход через Яндекс ID доступен только частным лицам.", 403);
      }
      flows.set(previous, { ...flow, expires: Date.now() + maxAge * 1000, verifier: "", profile });
      return redirect(origin + prefix + "/finish");
    }
    if (step !== "finish" || !flow.profile) return failure();
    const profile = flow.profile;
    const existing = await database.prepare(`SELECT users.id, users.global_role, regional_accounts.kind
      FROM users LEFT JOIN regional_accounts ON regional_accounts.user_id = users.id WHERE users.email = ?`).bind(profile.email)
      .first<{ id: string; global_role: string; kind: string | null }>();
    if (existing && existing.id === flow.addAccount?.activeId) {
      flows.delete(previous);
      return failure("Выберите другой аккаунт Яндекса.", 403);
    }
    if (existing && (existing.kind !== "private" || existing.global_role !== "user")) {
      flows.delete(previous);
      return failure("Вход через Яндекс ID доступен только частным лицам.", 403);
    }
    const formOptions = { existing: !!existing, first: profile.first, last: profile.last, site, action: prefix + "/finish" };
    if (request.method === "GET") return yandexFinishPage(formOptions);
    if (request.method !== "POST" || request.headers.get("origin") !== origin) {
      return failure("Не удалось подтвердить отправку формы. Откройте её заново и повторите попытку.", 403, !!flow.addAccount);
    }
    const values = await finishForm(request);
    if (flows.get(previous) !== flow || flow.expires <= Date.now()) return failure();
    if (existing) {
      const address = request.headers.get("x-real-ip") || "";
      if (!allowRegionalAttempt("yandex-link", isIP(address) ? address : "unknown", profile.email)) return failure("Повторите попытку позже.", 429);
      const password = values.get("password") || "";
      if (!password || password.length > 1024) return failure();
      const identity = await verifyPasswordLogin(new Request(site), profile.email, password).catch(() => null);
      if (!identity) return yandexFinishPage({ ...formOptions, error: "Проверьте пароль вашего аккаунта Room Design." });
      if (flows.get(previous) !== flow || flow.expires <= Date.now()) return failure();
      const { user, verifiedHash } = identity;
      if (user.id !== existing.id || user.role !== "user") return failure();
      flows.delete(previous);
      const now = new Date().toISOString();
      const result = await database.prepare(`INSERT INTO auth_identities (id, user_id, provider, provider_user_id, created_at, updated_at)
        SELECT ?, users.id, 'yandex', ?, ?, ? FROM users JOIN regional_accounts ON regional_accounts.user_id = users.id
        WHERE users.id = ? AND users.global_role = 'user' AND users.password_hash = ? AND regional_accounts.kind = 'private'`)
        .bind(crypto.randomUUID(), profile.subject, now, now, user.id, verifiedHash).run();
      return result.meta.changes ? await issue(user.id, flow, request) : failure();
    }
    const first = values.get("first")?.trim(), last = values.get("last")?.trim();
    if (!first || !last || first.length > 80 || last.length > 80 || !values.has("privacy") || !values.has("offer"))
      return yandexFinishPage({
        ...formOptions, first: first?.slice(0, 80) || "", last: last?.slice(0, 80) || "",
        privacy: values.has("privacy"), offer: values.has("offer"), marketing: values.has("marketing"),
        error: "Укажите имя и фамилию и примите обязательные условия.",
      });
    flows.delete(previous);
    const user = await register(new Request(site), profile.email, secret(), { firstName: first, lastName: last }, {
      kind: "private", companyName: "", privacyVersion: config.privacy, offerVersion: config.offer,
      marketingConsent: values.has("marketing"), yandexSubject: profile.subject,
    });
    return await issue(user.id, flow, request);
  } catch { return failure(undefined, 400, !!flow?.addAccount); }
}
