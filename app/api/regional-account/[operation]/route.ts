import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { after } from "next/server";
import { changePassword, createSession, currentUser, deleteSession, ensureStore, normalizeEmail,
  register, updateProfile, verifyPasswordLogin } from "@/lib/auth";
import { database } from "@/lib/server-runtime";
import { passwordMailSettings, regionalRecoveryOrigin, sendPasswordMail } from "@/lib/password-recovery-mail";
import { regionalBrowserOriginAllowed } from "@/lib/regional-account-origins";
import { allowRegionalAttempt, ensureRegionalAccountStore, exchangeRegionalSiteTicket, issueRegionalSiteTicket,
  regionalSiteIdentity, regionalTokenPattern, revokeRegionalSiteSession } from "@/lib/regional-account-store";
import { POST as requestRecovery } from "../../auth/forgot-password/route";
import { POST as resetPassword } from "../../auth/reset-password/route";
import { GET as readProfile } from "../../account/profile/route";

export const runtime = "nodejs";
const privateCookieName = "__Host-rd_regional_account";
const previewCookieName = "rd_regional_account";
const age = 14 * 24 * 60 * 60;
const digest = (secret: string) => createHash("sha256").update(secret).digest();

function unexpectedInput(): never {
  throw new Error("Проверьте поля формы.");
}

function field(body: Record<string, unknown>, key: string, limit: number) {
  const value = body[key];
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > limit) return unexpectedInput();
  return value;
}

async function boundedJson(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.match(/^application\/json(?:\s*;|$)/i)) return unexpectedInput();
  const reader = request.body?.getReader();
  if (!reader) return unexpectedInput();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let encoded = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 8_192) {
      await reader.cancel();
      return unexpectedInput();
    }
    encoded += decoder.decode(value, { stream: true });
  }
  const body: unknown = JSON.parse(encoded + decoder.decode());
  if (!body || typeof body !== "object" || Array.isArray(body)) return unexpectedInput();
  return body as Record<string, unknown>;
}

function config() {
  if (process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_AUTHORITY !== "1") return null;
  const browserOrigin = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SITE;
  const apiSecret = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SECRET;
  const privacyVersion = process.env.ROOM_DESIGN_REGIONAL_PRIVACY_VERSION;
  const offerVersion = process.env.ROOM_DESIGN_REGIONAL_OFFER_VERSION;
  if (!browserOrigin || !apiSecret || apiSecret.length < 32 || !privacyVersion || !offerVersion) return null;
  const browserURL = new URL(browserOrigin);
  if (browserURL.origin !== browserOrigin || (process.env.NODE_ENV === "production" && browserURL.protocol !== "https:")) return null;
  return { browserOrigin, apiSecret, privacyVersion, offerVersion };
}

function personalCookie(request: Request, token = "") {
  const secure = new URL(request.url).protocol === "https:" || process.env.NODE_ENV === "production";
  return `${secure ? privateCookieName : previewCookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? age : 0}${secure ? "; Secure" : ""}`;
}

function toPersonalRequest(request: Request, origin: string, body?: Record<string, unknown>) {
  const name = process.env.NODE_ENV === "production" || new URL(request.url).protocol === "https:"
    ? privateCookieName : previewCookieName;
  const value = request.headers.get("cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(name + "="))?.slice(name.length + 1) || "";
  const headers = new Headers({ "content-type": "application/json" });
  if (regionalTokenPattern.test(value)) headers.set("cookie", `room_session=${value}`);
  const ip = request.headers.get("x-real-ip");
  if (ip) headers.set("x-real-ip", ip);
  return new Request(origin, { method: request.method, headers, body: body && JSON.stringify(body) });
}

type RouteContext = { params: Promise<{ operation: string }> };
async function handle(request: Request, { params }: RouteContext) {
  const configuration = config();
  if (!configuration) return new Response(null, { status: 404 });
  const { operation } = await params;
  const internal = ["exchange", "inspect", "revoke"].includes(operation);
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Origin" });
  const reply = (body: unknown, status = 200, token?: string) => {
    if (token !== undefined) headers.set("Set-Cookie", personalCookie(request, token));
    return Response.json(body, { status, headers });
  };
  if (internal) {
    const authorization = request.headers.get("authorization") || "";
    if (!timingSafeEqual(digest(authorization), digest("Bearer " + configuration.apiSecret))) {
      return reply({ error: "Доступ закрыт." }, 403);
    }
  } else {
    const origin = request.headers.get("origin");
    const regionalReset = operation === "reset-password" && origin === regionalRecoveryOrigin();
    if (!origin || (!regionalReset && !regionalBrowserOriginAllowed(origin, configuration.browserOrigin))) {
      return reply({ error: "Доступ закрыт." }, 403);
    }
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      return new Response(null, { status: 204, headers });
    }
  }
  const method = operation === "profile" ? ["GET", "PATCH"] : ["POST"];
  if (!method.includes(request.method)) return reply({ error: "Метод недоступен." }, 405);
  try {
    const body = request.method === "GET" ? {} : await boundedJson(request);
    await ensureStore();
    await ensureRegionalAccountStore();
    if (internal) {
      const token = field(body, "token", 43);
      if (!regionalTokenPattern.test(token)) return reply({ error: "Сеанс недействителен." }, 401);
      if (operation === "exchange") {
        const siteToken = exchangeRegionalSiteTicket(token);
        return siteToken ? reply({ token: siteToken }) : reply({ error: "Сеанс недействителен." }, 401);
      }
      if (operation === "revoke") {
        await revokeRegionalSiteSession(token);
        return reply({ ok: true });
      }
      const identity = await regionalSiteIdentity(token);
      return identity ? reply(identity) : reply({ error: "Сеанс недействителен." }, 401);
    }

    const personal = toPersonalRequest(request, configuration.browserOrigin, request.method === "GET" ? undefined : body);
    if (operation === "register" || operation === "login") {
      const email = normalizeEmail(field(body, "email", 254));
      const password = field(body, "password", 1024);
      const address = request.headers.get("x-real-ip") || "";
      if (!allowRegionalAttempt(operation, isIP(address) ? address : "unknown", email)) {
        return reply({ error: "Слишком много попыток. Попробуйте позже." }, 429);
      }
      let session: string;
      if (operation === "register") {
        const mailSettings = passwordMailSettings();
        if (!mailSettings) return reply({ error: "Регистрация временно недоступна. Попробуйте позже." }, 503);
        if (body.privacyAcknowledged !== true || body.offerAccepted !== true) {
          return reply({ error: "Подтвердите политику конфиденциальности и публичную оферту." }, 400);
        }
        if (body.kind !== "private" && body.kind !== "company") return reply({ error: "Выберите тариф." }, 400);
        const phone = field(body, "phone", 50);
        if (body.kind === "company" && !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))) {
          return reply({ error: "Укажите телефон." }, 400);
        }
        const lastName = field(body, "lastName", 80);
        if (!lastName.trim()) return reply({ error: "Укажите фамилию." }, 400);
        const user = await register(personal, email, password, {
          firstName: field(body, "firstName", 80), lastName, phone,
        }, {
          kind: body.kind, companyName: field(body, "companyName", 160).trim(),
          privacyVersion: configuration.privacyVersion, offerVersion: configuration.offerVersion,
          marketingConsent: body.marketingConsent === true,
        });
        session = await createSession(user);
        const plan = body.kind === "private" ? "Частное лицо" : "Компания";
        after(async () => {
          try {
            await sendPasswordMail(mailSettings, user.email, "Регистрация в Room Design", [
              "Ваш аккаунт Room Design создан.",
              `Выбранный тариф — «${plan}».`,
              `Войти в аккаунт: ${configuration.browserOrigin}/?auth=login`,
              "Если вы не регистрировались, напишите нам: info@roomdesign.com.ru.",
            ].join("\n\n"));
          } catch {
            console.error("[regional-account] Registration email delivery failed");
          }
        });
      } else {
        const { user, verifiedHash } = await verifyPasswordLogin(personal, email, password);
        if (!await database.prepare("SELECT 1 FROM regional_accounts WHERE user_id = ?").bind(user.id).first()) {
          return reply({ error: "Войдите через действующий аккаунт Room Design." }, 401);
        }
        session = await createSession(user, verifiedHash);
      }
      const ticket = issueRegionalSiteTicket(session);
      return ticket ? reply({ ticket }, 200, session) : reply({ error: "Не удалось открыть сеанс." }, 503);
    }

    if (operation === "forgot-password" || operation === "reset-password") {
      const response = await (operation === "forgot-password" ? requestRecovery(personal) : resetPassword(personal));
      return reply(await response.json(), response.status, operation === "reset-password" && response.ok ? "" : undefined);
    }
    if (operation === "logout") {
      await deleteSession(personal);
      return reply({ ok: true }, 200, "");
    }
    if (operation !== "profile" && operation !== "password") return reply({ error: "Операция недоступна." }, 404);
    const user = await currentUser(personal);
    if (!user) return reply({ error: "Войдите в аккаунт." }, 401);
    if (operation === "password") {
      await changePassword(user, field(body, "currentPassword", 1024), field(body, "newPassword", 1024));
      await database.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
      return reply({ ok: true }, 200, "");
    }
    if (request.method === "GET") {
      const response = await readProfile(personal);
      return reply(await response.json(), response.status);
    }
    const update = await updateProfile(user, {
      firstName: field(body, "firstName", 80), lastName: field(body, "lastName", 80),
      phone: field(body, "phone", 50), companyRole: field(body, "companyRole", 160),
    });
    return reply({ user: update });
  } catch {
    const message = operation === "login" ? "Неверный email или пароль." : "Не удалось выполнить операцию. Проверьте данные.";
    return reply({ error: message }, operation === "login" ? 401 : 400);
  }
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const OPTIONS = handle;
