import { regionalCutoverApplies } from "@/lib/regional-cutover";
import { after } from "next/server";
import { clearSessionCookie, resetPassword } from "@/lib/auth";
import { passwordMailSettings, sendPasswordMail } from "@/lib/password-recovery-mail";

const headers = { "Cache-Control": "no-store" };
const invalidLink = "Ссылка недействительна, устарела или уже использована.";

export async function POST(request: Request) {
  if (regionalCutoverApplies(request)) {
    return Response.json({ error: "Воспользуйтесь новой формой Room Design." }, { status: 403 });
  }
  const body = request.headers.get("content-type")?.startsWith("application/json")
    ? await request.json().catch(() => null)
    : null;
  if (typeof body?.token !== "string" || !/^[\w-]{43}$/.test(body.token)) {
    return Response.json({ error: invalidLink }, { status: 400, headers });
  }
  if (typeof body.password !== "string" || body.password.length < 8 || body.password.length > 1024) {
    return Response.json({ error: "Введите пароль длиной от 8 до 1024 символов." }, { status: 400, headers });
  }
  if (body.password !== body.confirmation) {
    return Response.json({ error: "Пароли не совпадают." }, { status: 400, headers });
  }

  try {
    const account = await resetPassword(body.token, body.password);
    if (!account) return Response.json({ error: invalidLink }, { status: 400, headers });
    const settings = passwordMailSettings();
    if (settings) {
      after(async () => {
        try {
          await sendPasswordMail(settings, account.email, "Пароль изменён · Room Design", [
            "Пароль вашего аккаунта Room Design изменён. Войдите с новым паролем.",
            "Если вы не меняли пароль, обратитесь в Room Design: info@roomdesign.com.ru.",
          ].join("\n\n"));
        } catch {
          console.error("[password-recovery] Could not send confirmation email");
        }
      });
    }
    return Response.json({ ok: true }, { headers: { ...headers, "Set-Cookie": clearSessionCookie } });
  } catch {
    return Response.json({ error: "Не удалось сохранить пароль. Попробуйте ещё раз." }, { status: 500, headers });
  }
}
