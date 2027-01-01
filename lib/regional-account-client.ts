import type { RegionalSiteIdentity } from "./regional-account-store.ts";
import { database } from "./server-runtime.ts";

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const regionalSessionPrefix = "region_";

function configuration() {
  const origin = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN;
  const secret = process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SECRET;
  if (!origin || !secret || secret.length < 32) return null;
  const target = new URL(origin);
  if (origin !== target.origin || (process.env.NODE_ENV === "production" && target.protocol !== "https:")) return null;
  return { origin, secret };
}

async function regionalRequest(operation: "exchange" | "inspect" | "revoke", value: string) {
  const config = configuration();
  if (!config || !tokenPattern.test(value)) return null;
  try {
    const response = await fetch(`${config.origin}/api/regional-account/${operation}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.secret}` },
      body: JSON.stringify({ token: value }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(process.env.NODE_ENV === "development" ? 15_000 : 3000),
    });
    if (!response.ok) return null;
    return await response.json() as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function exchangeRegionalTicket(ticket: string) {
  const issued = await regionalRequest("exchange", ticket);
  return typeof issued?.token === "string" && tokenPattern.test(issued.token) ? issued.token : null;
}

export async function inspectRegionalToken(token: string): Promise<RegionalSiteIdentity | null> {
  const state = await regionalRequest("inspect", token);
  if (!state || typeof state.id !== "string" || !idPattern.test(state.id) ||
      (state.kind !== "private" && state.kind !== "company") ||
      typeof state.expiresAt !== "string" || !(Date.parse(state.expiresAt) > Date.now())) return null;
  return { id: state.id, kind: state.kind, expiresAt: state.expiresAt };
}

export async function revokeRegionalToken(token: string) {
  return !!(await regionalRequest("revoke", token))?.ok;
}

export async function provisionRegionalIdentity(identity: RegionalSiteIdentity, tenantId: string) {
  const now = new Date().toISOString();
  const emailPlaceholder = `${identity.id}@regional-account.invalid`;
  const privateAccount = identity.kind === "private";
  const planId = privateAccount ? "plan_roomdesign_private" : "plan_roomdesign_company";
  return database.transaction((db) => {
    const previous = db.prepare("SELECT email FROM users WHERE id = ?").get(identity.id);
    if (previous && previous.email !== emailPlaceholder) return false;
    db.prepare(`INSERT INTO users (id, email, password_hash, password_salt, password_algorithm,
      password_iterations, global_role, created_at, last_login_at)
      VALUES (?, ?, '', '', 'regional', 600000, 'user', ?, ?)
      ON CONFLICT (id) DO UPDATE SET last_login_at = excluded.last_login_at`)
      .run(identity.id, emailPlaceholder, now, now);
    db.prepare(`INSERT OR IGNORE INTO tenant_memberships (tenant_id, user_id, role, created_at)
      VALUES (?, ?, 'member', ?)`).run(tenantId, identity.id, now);
    db.prepare(`INSERT OR IGNORE INTO plans (id, code, name, included_tokens, billing_period, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(planId, identity.kind, privateAccount ? "Частное лицо" : "Компания", privateAccount ? 30 : 0, privateAccount ? null : "month", now, now);
    const configuredPlan = db.prepare("SELECT id FROM plans WHERE code = ?").get(identity.kind);
    if (!configuredPlan || typeof configuredPlan.id !== "string") throw new Error("Regional account plan is unavailable.");
    db.prepare(`INSERT INTO subscriptions (id, user_id, plan_id, status, started_at, current_period_start, created_at, updated_at)
      SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM subscriptions WHERE user_id = ?)`)
      .run(crypto.randomUUID(), identity.id, configuredPlan.id, privateAccount ? "active" : "pending", now, now, now, now, identity.id);
    if (privateAccount) {
      const creditId = `regional-registration:${identity.id}`;
      db.prepare(`INSERT OR IGNORE INTO token_accounts (id, user_id, balance, created_at, updated_at)
        VALUES (?, ?, 0, ?, ?)`).run(crypto.randomUUID(), identity.id, now, now);
      const credited = db.prepare(`INSERT INTO token_transactions
        (id, user_id, type, amount, balance_before, balance_after, description, metadata_json, idempotency_key, created_at)
        SELECT ?, user_id, 'subscription_credit', 30, balance, balance + 30, 'Стартовые токены', '{}', ?, ?
        FROM token_accounts WHERE user_id = ? ON CONFLICT (idempotency_key) DO NOTHING`)
        .run(crypto.randomUUID(), creditId, now, identity.id);
      if (credited.changes) db.prepare("UPDATE token_accounts SET balance = balance + 30, updated_at = ? WHERE user_id = ?")
        .run(now, identity.id);
    }
    return true;
  });
}
