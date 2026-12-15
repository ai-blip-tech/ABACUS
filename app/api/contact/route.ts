import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { CABINET_ORDER_RECIPIENT, isCabinetOrderPhone } from "@/lib/cabinet-order";

export const runtime = "nodejs";

const maxBodyBytes = 32 * 1024;

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

async function readContactBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const expectedOrigin = host && (protocol === "https" || protocol === "http") ? `${protocol}://${host}` : url.origin;
  if (origin !== url.origin && origin !== expectedOrigin) {
    return failure("Откройте форму в Room Design и попробуйте ещё раз.", 403);
  }

  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return failure("Не удалось прочитать сообщение.", 415);
  }

  let data: { name?: unknown; phone?: unknown; message?: unknown };
  try {
    data = await readContactBody(request);
  } catch {
    return failure("Не удалось прочитать сообщение.", 400);
  }

  const name = typeof data?.name === "string" ? data.name.trim() : "";
  const phone = typeof data?.phone === "string" ? data.phone.trim() : "";
  const message = typeof data?.message === "string" ? data.message.trim() : "";
  if (!name || name.length > 120 || /[\r\n\0]/.test(name)) return failure("Проверьте имя.", 400);
  if (phone.length > 40 || /[\r\n]/.test(phone) || !isCabinetOrderPhone(phone)) return failure("Проверьте номер телефона.", 400);
  if (!message || message.length > 4000) return failure("Введите сообщение длиной до 4000 символов.", 400);

  const smtpUrl = process.env.ROOM_DESIGN_ORDER_SMTP_URL;
  const from = process.env.ROOM_DESIGN_ORDER_FROM;
  const preview = !smtpUrl && process.env.NODE_ENV === "development";
  const unavailable = "Сейчас отправить сообщение не удалось. Попробуйте чуть позже.";
  if (!preview && (!smtpUrl || !from)) return failure(unavailable, 503);

  const mail = {
    from: preview ? "preview@roomdesign.com.ru" : from,
    to: CABINET_ORDER_RECIPIENT,
    subject: "Room Design — сообщение с сайта",
    text: `Имя: ${name}\nНомер телефона: ${phone}\n\n${message}`,
  };

  try {
    if (preview) {
      const { runtimeDataRoot } = await import("@/lib/server-runtime");
      const result = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(mail);
      const outbox = join(runtimeDataRoot, "contact-mail-preview");
      await mkdir(outbox, { recursive: true, mode: 0o700 });
      await writeFile(join(outbox, randomUUID() + ".eml"), result.message, { mode: 0o600 });
    } else {
      const result = await nodemailer.createTransport({
        url: smtpUrl, requireTLS: true, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
      }).sendMail(mail);
      if (!result.accepted.length) return failure(unavailable, 502);
    }
  } catch {
    return failure(unavailable, 502);
  }

  return Response.json({ ok: true });
}
