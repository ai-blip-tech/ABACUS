import { regionalBrowserOriginAllowed } from "@/lib/regional-account-origins";

export function regionalAccountAvailable() {
  return typeof window !== "undefined" &&
    regionalBrowserOriginAllowed(window.location.origin, process.env.NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_SITE) &&
    !!process.env.NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN;
}

function regionalRequest(operation: string, init?: RequestInit) {
  return fetch(`${process.env.NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN}/api/regional-account/${operation}`, {
    ...init,
    credentials: "include",
    cache: "no-store",
  });
}

export function readRegionalAccounts(signal?: AbortSignal) {
  return regionalRequest("accounts", { signal });
}

async function acceptTicket(response: Response): Promise<Response> {
  if (!response.ok) return response;
  const { ticket } = await response.json();
  if (!ticket) return Response.json({ ok: true });
  const exchange = await fetch("/api/auth/regional-session", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket }),
  });
  if (!exchange.ok) return exchange;
  return accountRequest("/api/auth/me");
}

export async function switchRegionalAccount(id: string) {
  return acceptTicket(await regionalRequest("switch-account", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }),
  }));
}

async function legacyAdministrator() {
  try {
    const response = await fetch("/api/auth/me", { cache: "no-store" });
    return response.ok && (await response.json())?.user?.role === "admin";
  } catch {
    return false;
  }
}

export async function accountRequest(path: string, init?: RequestInit): Promise<Response> {
  if (!regionalAccountAvailable()) return fetch(path, init);
  if (path === "/api/auth/login" || path === "/api/auth/register") {
    if (path.endsWith("/login") && new URLSearchParams(location.search).get("administrator") === "1") return fetch(path, init);
    return acceptTicket(await regionalRequest(path.split("/").at(-1)!, init));
  }
  if (path === "/api/auth/add-account") return acceptTicket(await regionalRequest("add-account", init));
  if (path === "/api/auth/forgot-password" || path === "/api/auth/reset-password") {
    return regionalRequest(path.split("/").at(-1)!, init);
  }
  if (path === "/api/auth/me") {
    const response = await fetch(path, init);
    if (!response.ok) return response;
    const payload = await response.clone().json();
    if (payload?.user?.role !== "user" || payload?.user?.email !== "") return response;
    const result = await regionalRequest("profile", init);
    if (!result.ok) return response;
    const { profile } = await result.json();
    if (profile?.id !== payload.user.id) return Response.json({ user: null }, { status: 409 });
    return Response.json({
      ...payload,
      user: {
        ...payload.user, email: profile.email, firstName: profile.first_name, lastName: profile.last_name,
        phone: profile.phone, companyRole: profile.company_role,
      },
    });
  }
  if (path === "/api/auth/logout") {
    const response = await regionalRequest("logout", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    });
    if (!response.ok) return response;
    const next = await response.clone().json();
    if (next.ticket) return acceptTicket(response);
  }
  if ((path === "/api/account/profile" || path === "/api/account/password" || path === "/api/account/change-password") &&
      !await legacyAdministrator()) {
    const profile = path.endsWith("/profile");
    return regionalRequest(profile ? "profile" : "password", { ...init, method: profile ? init?.method ?? "GET" : "POST" });
  }
  return fetch(path, init);
}
