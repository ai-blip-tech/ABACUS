import { randomBytes } from "node:crypto";
import { regionalRecoveryOrigin } from "@/lib/password-recovery-mail";

export const runtime = "nodejs";

export function GET() {
  if (!regionalRecoveryOrigin()) return new Response(null, { status: 404 });
  const nonce = randomBytes(18).toString("base64");
  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Восстановление пароля · Room Design</title>
  <style nonce="${nonce}">
    body{font:1rem/1.5 system-ui,sans-serif;color:#211a18;background:#fff;margin:0}
    main{max-width:30rem;margin:10vh auto;padding:1.5rem}
    label,input{display:block;width:100%;box-sizing:border-box}
    input{font:inherit;padding:.6rem;margin:.3rem 0 1rem;border:1px solid #79706d;border-radius:.25rem}
    button{font:inherit;padding:.6rem 1.25rem;background:#890f27;color:white;border:0;border-radius:2rem}
    a{color:#890f27}
  </style>
</head>
<body>
<main>
  <h1>Восстановление пароля</h1>
  <form hidden>
    <label>Новый пароль <input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="1024" required></label>
    <label>Повторите новый пароль <input name="confirmation" type="password" autocomplete="new-password" minlength="8" maxlength="1024" required></label>
    <button>Сохранить пароль</button>
  </form>
  <p id="status" role="status">Откройте ссылку из письма восстановления.</p>
  <a href="https://roomdesign.com.ru/?auth=login">Вернуться в Room Design</a>
</main>
<script nonce="${nonce}">
  const token = new URLSearchParams(location.hash.slice(1)).get("token");
  const form = document.querySelector("form");
  const status = document.getElementById("status");
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    history.replaceState(null, "", location.pathname);
    form.hidden = false;
    status.textContent = "";
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = new FormData(form);
    const password = fields.get("password");
    const confirmation = fields.get("confirmation");
    if (password !== confirmation) {
      status.textContent = "Пароли не совпадают.";
      return;
    }
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const response = await fetch("/api/regional-account/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmation }),
        cache: "no-store"
      });
      const body = await response.json();
      if (!response.ok) {
        status.textContent = body.error || "Не удалось сохранить пароль.";
        return;
      }
      form.reset();
      form.hidden = true;
      status.textContent = "Пароль изменён. Теперь можно войти в Room Design.";
    } catch {
      status.textContent = "Сервис временно недоступен. Попробуйте ещё раз.";
    } finally {
      button.disabled = false;
    }
  });
</script>
</body></html>`;
  return new Response(html, { headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
    "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`,
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  } });
}
