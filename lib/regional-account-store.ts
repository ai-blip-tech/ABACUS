import { createHash, randomBytes } from "node:crypto";
import { database } from "./server-runtime.ts";

export type RegionalAccountKind = "private" | "company";

const ticketLifetimeMs = 60_000;
const regionalToken = () => randomBytes(32).toString("base64url");
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const sessionDigest = (value: string) => createHash("sha256").update(value).digest("base64url");
export const regionalTokenPattern = /^[A-Za-z0-9_-]{43}$/;

let setup: Promise<unknown> | undefined;

export async function ensureRegionalAccountStore() {
  setup ??= database.batch([
    database.prepare(`CREATE TABLE IF NOT EXISTS regional_accounts (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('private', 'company')),
      company_name TEXT NOT NULL DEFAULT '',
      privacy_version TEXT NOT NULL,
      offer_version TEXT NOT NULL,
      marketing_consent INTEGER NOT NULL CHECK (marketing_consent IN (0,1)),
      consent_at TEXT NOT NULL
    )`),
    database.prepare(`CREATE TABLE IF NOT EXISTS regional_site_tickets (
      ticket_hash TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    )`),
    database.prepare(`CREATE TABLE IF NOT EXISTS regional_site_sessions (
      token_hash TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE
    )`),
    database.prepare(`CREATE TABLE IF NOT EXISTS regional_browser_slots (
      group_hash TEXT NOT NULL,
      position INTEGER NOT NULL CHECK (position IN (0,1)),
      session_id TEXT NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
      PRIMARY KEY (group_hash, position)
    )`),
    database.prepare(`CREATE TABLE IF NOT EXISTS regional_access_limits (
      key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL
    )`),
  ]).catch((error) => {
    setup = undefined;
    throw error;
  });
  await setup;
}

export function allowRegionalAttempt(operation: string, address: string, email: string) {
  const now = Date.now();
  return database.transaction((db) => {
    db.prepare("DELETE FROM regional_access_limits WHERE expires_at <= ?").run(now);
    const increment = db.prepare(`INSERT INTO regional_access_limits (key, count, expires_at)
      VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1 WHERE count < ?`);
    const expiry = now + 15 * 60_000;
    if (!increment.run(digest(`${operation}:address:${address}`), expiry, 30).changes) return false;
    return Boolean(increment.run(digest(`${operation}:email:${email}`), expiry, 10).changes);
  });
}

export function regionalAccountRegistration(userId: string, registration: {
  kind: RegionalAccountKind;
  companyName: string;
  privacyVersion: string;
  offerVersion: string;
  marketingConsent: boolean;
}, consentedAt: string) {
  return database.prepare(`INSERT INTO regional_accounts
    (user_id, kind, company_name, privacy_version, offer_version, marketing_consent, consent_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(userId, registration.kind, registration.companyName, registration.privacyVersion,
      registration.offerVersion, Number(registration.marketingConsent), consentedAt);
}

export function issueRegionalSiteTicket(personalToken: string) {
  const ticket = regionalToken();
  const now = Date.now();
  const issued = database.transaction((db) => {
    db.prepare("DELETE FROM regional_site_tickets WHERE expires_at <= ?").run(now);
    return db.prepare(`INSERT INTO regional_site_tickets (ticket_hash, session_id, expires_at)
      SELECT ?, sessions.id, ? FROM sessions JOIN regional_accounts ON regional_accounts.user_id = sessions.user_id
      WHERE sessions.token_hash = ? AND sessions.expires_at > ?`)
      .run(digest(ticket), now + ticketLifetimeMs, sessionDigest(personalToken), new Date(now).toISOString()).changes;
  });
  return issued ? ticket : null;
}

export type RegionalSiteIdentity = { id: string; kind: RegionalAccountKind; expiresAt: string };

export function exchangeRegionalSiteTicket(ticket: string) {
  const token = regionalToken();
  const now = Date.now();
  const issued = database.transaction((db) => {
    const row = db.prepare(`DELETE FROM regional_site_tickets
      WHERE ticket_hash = ? AND expires_at > ? RETURNING session_id`)
      .get(digest(ticket), now) as { session_id: string } | undefined;
    if (!row) return false;
    return Boolean(db.prepare(`INSERT INTO regional_site_sessions (token_hash, session_id)
      SELECT ?, id FROM sessions WHERE id = ? AND expires_at > ?`)
      .run(digest(token), row.session_id, new Date(now).toISOString()).changes);
  });
  return issued ? token : null;
}

export function regionalSiteIdentity(token: string) {
  return database.prepare(`SELECT users.id, regional_accounts.kind, sessions.expires_at AS expiresAt
    FROM regional_site_sessions JOIN sessions ON sessions.id = regional_site_sessions.session_id
    JOIN users ON users.id = sessions.user_id
    JOIN regional_accounts ON regional_accounts.user_id = users.id
    WHERE regional_site_sessions.token_hash = ? AND sessions.expires_at > ?`)
    .bind(digest(token), new Date().toISOString()).first<RegionalSiteIdentity>();
}

export function revokeRegionalSiteSession(token: string) {
  return database.prepare("DELETE FROM regional_site_sessions WHERE token_hash = ?").bind(digest(token)).run();
}
