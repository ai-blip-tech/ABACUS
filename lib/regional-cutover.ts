import { existsSync } from "node:fs";

const legacyTenantHosts = new Set([
  "norr-club.testaimoblernorr.chatgpt.site", "roomdesign.norrmobler.ru",
  "configurator.norrmobler.ru", "configurator.normobler.ru",
  ...(process.env.NODE_ENV === "production" ? [] : ["norr.localhost"]),
]);

function requestHostname(request: Request) {
  // Next.js may build request.url with the loopback listener address.
  // Nginx forwards the virtual host as Host on both production sites.
  const host = request.headers.get("host");
  return host ? host.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "") :
    new URL(request.url).hostname;
}

export function regionalAuthApplies(request: Request) {
  return process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_AUTHORITY !== "1" &&
    !!process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SITE &&
    !legacyTenantHosts.has(requestHostname(request));
}

export function regionalCutoverApplies(request: Request) {
  if (!regionalAuthApplies(request)) return false;
  const activationFile = process.env.ROOM_DESIGN_REGIONAL_ENFORCE_FILE;
  return process.env.ROOM_DESIGN_REGIONAL_ENFORCE === "1" ||
    (!!activationFile && existsSync(activationFile));
}

export function isProtectedLegacyAdmin(email: string) {
  const protectedEmail = process.env.ROOM_DESIGN_REGIONAL_LEGACY_ADMIN?.trim().toLowerCase();
  return !!protectedEmail && email.trim().toLowerCase() === protectedEmail;
}

export function regionalBrowserSession(request: Request) {
  return /(?:^|;\s*)room_session=region_[A-Za-z0-9_-]{43}(?:;|$)/.test(request.headers.get("cookie") || "");
}
