import { regionalCutoverApplies } from "@/lib/regional-cutover";
import { isIP } from "node:net";
import { after } from "next/server";
import { discardPasswordReset, issuePasswordReset, normalizeEmail, passwordResetLifetimeMinutes } from "@/lib/auth";
import { passwordMailSettings, passwordResetLink, sendPasswordMail } from "@/lib/password-recovery-mail";

const headers = { "Cache-Control": "no-store" };
const emailPattern = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/u;

export async function POST(request: Request) {
  if (regionalCutoverApplies(request)) {
    return Response.json({ error: "Воспользуйтесь новой формой Room Design." }, { status: 403 });
  }
  const body = request.headers.get("content-type")?.startsWith("application/json")
    ? await request.json().catch(() => null)
    : null;
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  if (email.length > 254 || !emailPattern.test(email)) {
    return Response.json({ error: "Укажите корректный email." }, { status: 400, headers });
  }
  const settings = passwordMailSettings();
  if (!settings) {
    return Response.json({ error: "Отправка писем временно недоступна. Попробуйте позже." }, { status: 503, headers });
  }

  const realAddress = request.headers.get("x-real-ip")?.trim() || "";
  const forwardedAddress = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "";
  const clientAddress = isIP(realAddress) ? realAddress : isIP(forwardedAddress) ? forwardedAddress : "unknown";
  after(async () => {
    let reset: Awaited<ReturnType<typeof issuePasswordReset>> = null;
    try {
      reset = await issuePasswordReset(email, clientAddress);
      if (!reset) return;
      await sendPasswordMail(settings, reset.email, "Восстановление пароля · Room Design", [
        "Чтобы создать новый пароль для Room Design, откройте ссылку:",
        passwordResetLink(request, reset.token),
        `Ссылка одноразовая и действует ${passwordResetLifetimeMinutes} минут.`,
        "Если вы не запрашивали восстановление пароля, просто проигнорируйте это письмо.",
      ].join("\n\n"));
    } catch {
      if (reset) await discardPasswordReset(reset.tokenHash).catch(() => {});
      console.error("[password-recovery] Could not send reset email");
    }
  });

  return Response.json({ ok: true }, { status: 202, headers });
}
