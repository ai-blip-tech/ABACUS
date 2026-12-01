import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { DatabaseSync } from "node:sqlite";

import { createGlobalAdmin, hashPassword } from "../scripts/create-admin.mjs";

const dataRoot = await mkdtemp(join(tmpdir(), "room-design-auth-test-"));
process.env.ROOM_DESIGN_DATA_DIR = dataRoot;

const adminEmail = "global-admin@example.test";
const adminPassword = ["test-only", "global-admin", "passphrase"].join("-");
const legacyEmail = "legacy-member@example.test";
const legacyPassword = ["test-only", "legacy-member", "passphrase"].join("-");
const orphanEmail = "orphan-user@example.test";
const databasePath = join(dataRoot, "room-design.sqlite");

const cliDatabase = new DatabaseSync(databasePath);
createGlobalAdmin(cliDatabase, {
  email: adminEmail,
  firstName: "Global",
  lastName: "Admin",
  password: adminPassword,
  passwordConfirmation: adminPassword,
});
cliDatabase.close();

const auth = await import("../lib/auth.ts");
const { database } = await import("../lib/server-runtime.ts");
await auth.ensureStore();

after(async () => {
  await rm(dataRoot, { recursive: true, force: true });
});

const requestAt = (hostname, token) => new Request(`https://${hostname}/api/auth/me`, token ? { headers: { cookie: `room_session=${token}` } } : undefined);
const request = (token) => requestAt("norr-club.testaimoblernorr.chatgpt.site", token);

async function insertUser({ id, email, password, iterations, membership }) {
  const credential = hashPassword(password, undefined, iterations);
  const now = new Date().toISOString();
  await database.prepare(`
    INSERT INTO users (
      id, email, password_hash, password_salt, password_algorithm,
      password_iterations, global_role, first_name, last_name, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'user', ?, ?, ?)
  `).bind(id, email, credential.hash, credential.salt, credential.algorithm, credential.iterations, "Test", "User", now).run();
  await database.prepare("INSERT INTO auth_identities (id, user_id, provider, provider_user_id, provider_email, created_at, updated_at) VALUES (?, ?, 'password', ?, ?, ?, ?)")
    .bind(`identity-${id}`, id, id, email, now, now).run();
  if (membership) {
    await database.prepare("INSERT INTO tenant_memberships (tenant_id, user_id, role, created_at) VALUES (?, ?, 'member', ?)")
      .bind("tenant_norrmobler", id, now).run();
  }
}

test("global admin without membership can login, restore a session, and pass requireAdmin", async () => {
  await database.prepare("INSERT INTO projects (id, user_id, tenant_id, name, project_type, created_at, updated_at) VALUES ('admin-existing-project', (SELECT id FROM users WHERE email = ?), 'tenant_norrmobler', 'Existing project', 'Квартира', ?, ?)")
    .bind(adminEmail, new Date().toISOString(), new Date().toISOString()).run();
  const admin = await auth.login(request(), adminEmail, adminPassword);
  assert.equal(admin.role, "admin");
  assert.equal(admin.tenantRole, null);
  assert.equal(admin.tenantSlug, "norrmobler");

  const token = await auth.createSession(admin);
  const sessionRequest = request(token);
  const current = await auth.currentUser(sessionRequest);
  const requiredAdmin = await auth.requireAdmin(sessionRequest);

  assert.equal(current?.email, adminEmail);
  assert.equal(current?.role, "admin");
  assert.equal(current?.tenantRole, null);
  assert.equal(requiredAdmin?.email, adminEmail);
  assert.equal((await auth.requireGlobalAdmin(sessionRequest))?.id, requiredAdmin?.id);
  assert.equal((await auth.requireTenantUser(sessionRequest))?.id, admin.id);
  const crossTenantAdmin = await auth.currentUser(new Request("https://roomdesign.com.ru/api/auth/me", { headers: { cookie: `room_session=${token}` } }));
  assert.equal(crossTenantAdmin?.id, admin.id);
  assert.equal(crossTenantAdmin?.tenantSlug, "norrmobler");
  assert.equal(crossTenantAdmin?.tenantRole, null);

  const membership = await database.prepare("SELECT COUNT(*) AS count FROM tenant_memberships WHERE user_id = ?")
    .bind(admin.id).first();
  assert.equal(membership?.count, 0);

  const meRoute = await readFile(new URL("../app/api/auth/me/route.ts", import.meta.url), "utf8");
  assert.match(meRoute, /currentUser\(request\)/);
});

test("legacy member with 100000 PBKDF2 iterations can login", async () => {
  await insertUser({ id: "legacy-member", email: legacyEmail, password: legacyPassword, iterations: 100_000, membership: true });
  const user = await auth.login(requestAt("roomdesign.com.ru"), legacyEmail, legacyPassword);
  assert.equal(user.role, "user");
  assert.equal(user.tenantRole, "member");
  assert.equal(user.tenantSlug, "norrmobler");
  const token = await auth.createSession(user);
  const restored = await auth.currentUser(requestAt("roomdesign.com.ru", token));
  assert.equal(restored?.id, "legacy-member");
  assert.equal(restored?.tenantSlug, "norrmobler");
  assert.equal((await auth.requireTenantUser(requestAt("roomdesign.com.ru", token)))?.id, "legacy-member");
  const oauthStyleLookup = await auth.userForRequest(requestAt("roomdesign.com.ru"), "legacy-member");
  assert.equal(oauthStyleLookup?.tenantSlug, "norrmobler");
  assert.equal(oauthStyleLookup?.tenantRole, "member");
});

test("ordinary user without tenant gets an explicit account configuration error", async () => {
  await insertUser({ id: "orphan-user", email: orphanEmail, password: legacyPassword, iterations: 100_000, membership: false });
  await assert.rejects(() => auth.login(requestAt("roomdesign.com.ru"), orphanEmail, legacyPassword), /не назначена организация/);
});

test("tenant admin role does not grant global admin authorization", async () => {
  const email = "tenant-admin@example.test";
  await insertUser({ id: "tenant-admin", email, password: legacyPassword, iterations: 100_000, membership: true });
  await database.prepare("UPDATE tenant_memberships SET role = 'admin' WHERE user_id = 'tenant-admin'").run();
  const user = await auth.login(request(), email, legacyPassword);
  const token = await auth.createSession(user);
  assert.equal((await auth.requireAdmin(request(token)))?.id, "tenant-admin");
  assert.equal(await auth.requireGlobalAdmin(request(token)), null);
});

test("direct Room Design traffic and NORR traffic resolve to separate tenants", async () => {
  const direct = await auth.tenantForRequest(new Request("https://roomdesign.com.ru/api/auth/register"));
  const directWww = await auth.tenantForRequest(new Request("https://www.roomdesign.com.ru/api/auth/register"));
  const preview = await auth.tenantForRequest(new Request("http://127.0.0.1:3124/api/auth/register"));
  const norr = await auth.tenantForRequest(new Request("https://norr-club.testaimoblernorr.chatgpt.site/api/auth/register"));
  const norrPartner = await auth.tenantForRequest(new Request("https://roomdesign.norrmobler.ru/api/auth/register"));
  const norrPreview = await auth.tenantForRequest(new Request("http://norr.localhost/api/auth/register"));
  assert.equal(direct.slug, "roomdesign");
  assert.equal(directWww.slug, "roomdesign");
  assert.equal(preview.slug, "roomdesign");
  assert.equal(norr.slug, "norrmobler");
  assert.equal(norrPartner.slug, "norrmobler");
  assert.equal(norrPreview.slug, "norrmobler");
});

test("an existing NORR member can sign in from either public Room Design entry point", async () => {
  const email = "cross-domain-member@example.test";
  await insertUser({ id: "cross-domain-member", email, password: legacyPassword, iterations: 100_000, membership: true });
  const fromPartner = await auth.login(requestAt("roomdesign.norrmobler.ru"), email, legacyPassword);
  const fromMain = await auth.login(requestAt("roomdesign.com.ru"), email, legacyPassword);
  assert.equal(fromPartner.id, "cross-domain-member");
  assert.equal(fromMain.id, "cross-domain-member");
  assert.equal(fromPartner.tenantSlug, "norrmobler");
  assert.equal(fromMain.tenantSlug, "norrmobler");
});

test("direct Room Design registration creates a Room Design membership", async () => {
  const email = "direct-room-design@example.test";
  const user = await auth.register(
    new Request("https://roomdesign.com.ru/api/auth/register"),
    email,
    ["test-only", "room-design", "passphrase"].join("-"),
    { firstName: "Direct" },
  );
  assert.equal(user.tenantSlug, "roomdesign");
  const membership = await database.prepare("SELECT tenant_id, role FROM tenant_memberships WHERE user_id = ?").bind(user.id).first();
  assert.equal(membership.tenant_id, "tenant_roomdesign");
  assert.equal(membership.role, "member");
});

test("reset links are one-time and revoke existing sessions and in-flight password login", async () => {
  const email = "password-reset@example.test";
  const site = requestAt("roomdesign.com.ru");
  const oldPassword = "test-only-old-password";
  const nextPassword = "test-only-new-password";
  const user = await auth.register(site, email, oldPassword, { firstName: "Recovery" });
  const oldSession = await auth.createSession(user);
  const pendingLogin = await auth.verifyPasswordLogin(site, email, oldPassword);
  const reset = await auth.issuePasswordReset(email, "192.0.2.1");
  assert.ok(reset);
  assert.equal(await auth.issuePasswordReset(email, "192.0.2.2"), null);
  assert.equal(await auth.issuePasswordReset("unknown@example.test", "192.0.2.1"), null);
  assert.equal(await auth.currentUser(requestAt("roomdesign.com.ru", oldSession)).then(value => value?.id), user.id);

  const results = await Promise.all([
    auth.resetPassword(reset.token, nextPassword),
    auth.resetPassword(reset.token, nextPassword),
  ]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(results.find(Boolean).id, user.id);
  assert.equal(await auth.resetPassword(reset.token, oldPassword), null);
  assert.equal(await auth.currentUser(requestAt("roomdesign.com.ru", oldSession)), null);
  await assert.rejects(() => auth.createSession(pendingLogin.user, pendingLogin.verifiedHash), /Пароль изменился/);
  await assert.rejects(() => auth.login(site, email, oldPassword), /Неверный email или пароль/);
  assert.equal((await auth.login(site, email, nextPassword)).id, user.id);
});

test("expired links and links issued before a manual password change cannot reset an account", async () => {
  const site = requestAt("roomdesign.com.ru");
  const password = "test-only-initial-password";
  const replacement = "test-only-replacement-password";
  const expired = await auth.register(site, "expired-reset@example.test", password, { firstName: "Expired" });
  const outdated = await auth.register(site, "outdated-reset@example.test", password, { firstName: "Outdated" });
  const expiredLink = await auth.issuePasswordReset(expired.email, "192.0.2.3");
  const outdatedLink = await auth.issuePasswordReset(outdated.email, "192.0.2.3");
  await database.prepare("UPDATE password_reset_tokens SET expires_at = ? WHERE user_id = ?").bind(Date.now() - 1000, expired.id).run();
  await auth.changePassword(outdated, password, replacement);
  assert.equal(await auth.resetPassword(expiredLink.token, replacement), null);
  assert.equal(await auth.resetPassword(outdatedLink.token, password), null);
  assert.equal((await auth.login(site, expired.email, password)).id, expired.id);
  assert.equal((await auth.login(site, outdated.email, replacement)).id, outdated.id);
});
