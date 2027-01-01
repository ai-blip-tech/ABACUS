import { createHash, randomBytes } from "node:crypto";
import { database } from "./server-runtime.ts";

const hash = (value: string) => createHash("sha256").update(value).digest("base64url");
const fresh = () => randomBytes(32).toString("base64url");
type Slot = { id: string; sessionId: string; position: number; firstName: string; lastName: string };
export const regionalGroupCookieName = "__Host-rd_regional_group";

type Query = Parameters<Parameters<typeof database.transaction>[0]>[0];
function slots(db: Query, active: string, group: string) {
  return db.prepare(`
    SELECT u.id, s.id AS sessionId, slots.position, u.first_name AS firstName, u.last_name AS lastName
    FROM regional_browser_slots slots JOIN sessions s ON s.id=slots.session_id
    JOIN users u ON u.id=s.user_id JOIN regional_accounts a ON a.user_id=u.id
    WHERE slots.group_hash=? AND u.global_role='user' AND a.kind='private' AND s.expires_at>?
      AND EXISTS (
        SELECT 1 FROM regional_browser_slots current JOIN sessions active ON active.id=current.session_id
        WHERE current.group_hash=slots.group_hash AND active.token_hash=? AND active.expires_at>?
      ) ORDER BY slots.position
  `).all(hash(group), new Date().toISOString(), hash(active), new Date().toISOString()) as Slot[];
}

export function regionalBrowserAccounts(active: string, group: string) {
  if (!active || !group) return [];
  return database.transaction(db => slots(db, active, group).map(({ sessionId: _session, ...account }) => account));
}

export function addRegionalBrowserAccount(active: string, group: string, token: string) {
  return database.transaction(db => {
    const time = new Date().toISOString();
    const get = db.prepare(`SELECT s.id, u.id AS user_id FROM sessions s JOIN users u ON u.id=s.user_id
      JOIN regional_accounts a ON a.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?
      AND u.global_role='user' AND a.kind='private'`);
    const current = get.get(hash(active), time) as {id:string; user_id:string}|undefined;
    const added = get.get(hash(token), time) as {id:string; user_id:string}|undefined;
    if (!current || !added || current.user_id === added.user_id) return null;
    const accounts = group ? slots(db, active, group) : [];
    if (accounts.length >= 2 || accounts.some(account => account.id === added.user_id)) return null;
    const result = accounts.length ? group : fresh();
    if (!accounts.length) {
      db.prepare("DELETE FROM regional_browser_slots WHERE session_id=?").run(current.id);
      db.prepare("INSERT INTO regional_browser_slots VALUES(?,?,?)").run(hash(result), 0, current.id);
    }
    const otherPosition = accounts[0]?.position === 1 ? 0 : 1;
    db.prepare("DELETE FROM regional_browser_slots WHERE group_hash=? AND position=?").run(hash(result), otherPosition);
    db.prepare("INSERT INTO regional_browser_slots VALUES(?,?,?)").run(hash(result), otherPosition, added.id);
    db.prepare("DELETE FROM regional_site_sessions WHERE session_id=?").run(current.id);
    return result;
  });
}

export function switchRegionalBrowserAccount(active: string, group: string, userId: string, logout = false) {
  if (!active || !group) return null;
  return database.transaction(db => {
    const choices = slots(db, active, group);
    const current = db.prepare("SELECT id FROM sessions WHERE token_hash=?").get(hash(active)) as {id:string}|undefined;
    if (!current) return null;
    const target = choices.find(account => account.sessionId !== current.id && (logout || account.id === userId));
    if (!target) return null;
    // Invalidate the old Amsterdam ticket-derived session so another tab cannot
    // continue to act as the previous account after switching the profile cookie.
    db.prepare("DELETE FROM regional_site_sessions WHERE session_id IN (?,?)").run(current.id, target.sessionId);
    if (logout) db.prepare("DELETE FROM sessions WHERE id=?").run(current.id);
    const token = fresh();
    db.prepare("UPDATE sessions SET token_hash=? WHERE id=?").run(hash(token), target.sessionId);
    return token;
  });
}
