import { createHmac, timingSafeEqual } from "node:crypto";

const lifetimeMs = 60_000;

function signature(key: string, userId: string, state: string, expires: number) {
  return createHmac("sha256", key)
    .update(JSON.stringify(["roomdesign:yandex-add:v1", userId, state, expires]))
    .digest("base64url");
}

export function yandexAddProof(key: string, userId: string, state: string) {
  const expires = Date.now() + lifetimeMs;
  return { expires: String(expires), proof: signature(key, userId, state, expires) };
}

export function verifyYandexAddProof(key: string, userId: string, state: string, expires: string, proof: string) {
  if (!/^\d{13}$/.test(expires) || !/^[A-Za-z0-9_-]{43}$/.test(proof)) return false;
  const deadline = Number(expires);
  const now = Date.now();
  return deadline > now && deadline <= now + lifetimeMs &&
    timingSafeEqual(Buffer.from(proof), Buffer.from(signature(key, userId, state, deadline)));
}
