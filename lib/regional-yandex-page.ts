import { createHash } from "node:crypto";

const styles = `
:root { color-scheme: light; font: 15px/1.4 Arial, sans-serif; color: #191817; background: #f6f4f3; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; }
main { width: min(100%, 480px); padding: 32px clamp(18px, 5vw, 32px); background: #fff; border: 1px solid #dfdedd; border-radius: 20px; box-shadow: 0 24px 70px #2b1d1426; }
h1 { margin: 0 0 16px; padding-bottom: 12px; border-bottom: 1px solid #dfdedd; color: #8c102a; font: 400 clamp(27px, 7vw, 37px)/1.05 Georgia, serif; }
p { margin: 0 0 16px; color: #605e5d; }
form { display: grid; gap: 16px; }
form p { margin: 0; }
.names { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr)); gap: 12px; }
label { display: grid; min-width: 0; gap: 2px; font-size: 14px; color: #605e5d; }
input:not([type="checkbox"]) { width: 100%; min-width: 0; height: 37px; padding: 2px 0; border: 0; border-bottom: 1px solid #b6b4b3; border-radius: 0; background: #fff; color: #191817; font: 16px/1.4 Arial, sans-serif; }
input:not([type="checkbox"]):focus { border-color: #8c102a; }
fieldset { display: grid; gap: 8px; min-width: 0; margin: 0; padding: 0; border: 0; }
fieldset label { grid-template-columns: 17px minmax(0, 1fr); align-items: start; gap: 9px; overflow-wrap: anywhere; }
input[type="checkbox"] { width: 17px; height: 17px; margin: 2px 0 0; accent-color: #8c102a; cursor: pointer; }
a { color: #8c102a; text-underline-offset: 2px; }
:is(button, a, input):focus-visible { outline: 2px solid #8c102a; outline-offset: 2px; }
button { min-height: 48px; width: 100%; padding: 8px 16px; border: 0; border-radius: 999px; font: inherit; color: #fff; cursor: pointer; background: linear-gradient(110deg, #932451, #7935a3, #384db5, #0a6878, #a54c1e, #932451); background-size: 320% 100%; }
[role="alert"] { color: #8c102a; }
@media (max-width: 520px) { body { padding: 14px; } }
@keyframes brand-gradient { from { background-position: 0% 50%; } to { background-position: 100% 50%; } }
@media (prefers-reduced-motion: no-preference) {
  button { animation: brand-gradient 4s ease-in-out infinite alternate; }
  button:is(:hover, :focus-visible) { animation-play-state: paused; }
}
`;

const styleHash = createHash("sha256").update(styles).digest("base64");
const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function render(title: string, content: string, status: number) {
  return new Response(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)} · Room Design</title><style>${styles}</style></head><body><main><h1>${escape(title)}</h1>${content}</main></body></html>`, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy": `default-src 'none'; style-src 'sha256-${styleHash}'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'`,
    },
  });
}

export function yandexFailurePage(message: string, backHref: string, status: number) {
  return render("Вход через Яндекс ID", `<p role="alert">${escape(message)}</p><a href="${escape(backHref)}">Вернуться ко входу</a>`, status);
}

export function yandexFinishPage({
  existing, first, last, site, action, error, privacy = false, offer = false, marketing = false,
}: {
  existing: boolean; first: string; last: string; site: string; action: string; error?: string;
  privacy?: boolean; offer?: boolean; marketing?: boolean;
}) {
  const description = existing
    ? '<p>Чтобы привязать Яндекс ID к вашему аккаунту, подтвердите пароль Room Design.</p>'
    : '<p>Проверьте имя и фамилию, чтобы завершить регистрацию через Яндекс ID.</p>';
  const fields = existing
    ? '<label>Пароль Room Design<input type="password" name="password" autocomplete="current-password" required maxlength="1024"></label>'
    : `<div class="names">
         <label>Имя<input name="first" value="${escape(first)}" autocomplete="given-name" maxlength="80" required></label>
         <label>Фамилия<input name="last" value="${escape(last)}" autocomplete="family-name" maxlength="80" required></label>
       </div>
       <fieldset aria-label="Согласия при регистрации">
         <label><input type="checkbox" name="privacy" required${privacy ? " checked" : ""}><span>Принимаю <a href="${escape(site)}/pricing?document=privacy#rd-privacy-title" target="_blank" rel="noopener">политику конфиденциальности</a></span></label>
         <label><input type="checkbox" name="offer" required${offer ? " checked" : ""}><span>Принимаю <a href="${escape(site)}/pricing?document=offer#rd-offer-title" target="_blank" rel="noopener">публичную оферту</a></span></label>
         <label><input type="checkbox" name="marketing"${marketing ? " checked" : ""}><span>Согласен получать информационно-рекламную рассылку Room Design</span></label>
       </fieldset>`;
  return render(existing ? "Привязка Яндекс ID" : "Создать личный аккаунт", `${description}
    <form method="post" action="${escape(action)}">
      ${fields}${error ? `<p role="alert">${escape(error)}</p>` : ""}
      <button type="submit">${existing ? "Привязать и войти" : "Создать аккаунт"}</button>
    </form>`, error ? 400 : 200);
}
