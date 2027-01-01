import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { isNorrConfiguratorHost } from "./configurator-account";
import { runtimeDataRoot } from "./server-runtime";

export function passwordMailSettings() {
  const smtpUrl = process.env.ROOM_DESIGN_ORDER_SMTP_URL;
  const from = process.env.ROOM_DESIGN_ORDER_FROM;
  if (smtpUrl && from) return { smtpUrl, from };
  return process.env.NODE_ENV === "development" ? { from: "preview@roomdesign.com.ru" } : null;
}

export function passwordResetLink(request: Request, token: string) {
  const url = new URL(request.url);
  const productionHosts = ["roomdesign.com.ru", "www.roomdesign.com.ru", "roomdesign.norrmobler.ru"];
  let origin = "https://roomdesign.com.ru";
  if (process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_AUTHORITY === "1" &&
      url.origin === process.env.ROOM_DESIGN_REGIONAL_ACCOUNT_SITE) {
    return `${url.origin}/reset-password#token=${token}`;
  }
  if (productionHosts.includes(url.hostname) || isNorrConfiguratorHost(url.hostname)) origin = `https://${url.hostname}`;
  if (process.env.NODE_ENV === "development" && ["localhost", "127.0.0.1", "[::1]", "norr.localhost"].includes(url.hostname)) {
    origin = url.origin;
  }
  return `${origin}/reset-password#token=${token}`;
}

export async function sendPasswordMail(
  settings: NonNullable<ReturnType<typeof passwordMailSettings>>, email: string, subject: string, text: string,
) {
  const message = { from: settings.from, to: { name: "", address: email }, subject, text };
  if (settings.smtpUrl) {
    await nodemailer.createTransport({
      url: settings.smtpUrl, requireTLS: true, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
    }).sendMail(message);
    return;
  }
  const mail = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(message);
  const outbox = join(runtimeDataRoot, "password-mail-preview");
  await mkdir(outbox, { recursive: true, mode: 0o700 });
  await writeFile(join(outbox, randomUUID() + ".eml"), mail.message, { mode: 0o600 });
}
