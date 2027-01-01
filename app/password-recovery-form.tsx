"use client";

import { accountRequest } from "@/app/regional-account-request";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";

import { configuratorAccountReturnPath, isNorrConfiguratorHost } from "@/lib/configurator-account";

const roomDesignLogin = "/?auth=login";
const configuratorReturn = () => {
  const norr = isNorrConfiguratorHost(location.host);
  return configuratorAccountReturnPath(new URLSearchParams(location.search).get("returnTo"), norr) ?? (norr ? "/" : "");
};
const subscribeToHash = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
const getToken = () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
const serverToken = () => "";

export default function PasswordRecoveryForm({ mode, onBack }: { mode: "request" | "reset"; onBack?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const token = useSyncExternalStore(subscribeToHash, getToken, serverToken);
  const returnTo = useSyncExternalStore(subscribeToHash, configuratorReturn, serverToken);
  const loginHref = returnTo || roomDesignLogin;
  const resetting = mode === "reset";
  const validLink = /^[\w-]{43}$/.test(token);
  const title = resetting
    ? done ? "Пароль изменён" : "Создайте новый пароль"
    : done ? "Проверьте почту" : "Восстановление пароля";
  const description = resetting
    ? done ? "Теперь вы можете войти в Room Design с новым паролем." : "Введите новый пароль дважды."
    : done
      ? "Если с этим адресом связан аккаунт Room Design с паролем, мы отправим письмо со ссылкой. Проверьте также папку «Спам»."
      : "Укажите email, с которым вы регистрировались в Room Design. Мы отправим ссылку для создания нового пароля.";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = fields.get("password");
    const confirmation = fields.get("confirmation");
    if (resetting && password !== confirmation) {
      setError("Пароли не совпадают.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await accountRequest(`/api/auth/${resetting ? "reset-password" : "forgot-password"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resetting ? { token, password, confirmation } : { email: fields.get("email") }),
        signal: AbortSignal.timeout(15_000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        setError(result?.error || "Не удалось завершить запрос. Попробуйте ещё раз.");
        return;
      }
      setDone(true);
      if (resetting) window.history.replaceState(null, "", "/reset-password");
    } catch {
      setError("Не удалось подключиться к Room Design. Проверьте интернет и попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  const Wrapper = onBack ? "div" : "main";
  return (
    <Wrapper className={onBack ? undefined : "password-recovery-screen"}>
      <section className="auth-card auth-card-compact password-recovery-card" aria-labelledby="password-recovery-title">
        <span>ROOM DESIGN</span>
        <h1 id="password-recovery-title">{title}</h1>
        <p role={done ? "status" : undefined}>
          {resetting && !done && !validLink ? "Откройте ссылку из письма или запросите новую." : description}
        </p>
        {!done && (!resetting || validLink) && (
          <form onSubmit={submit}>
            {resetting ? <>
              <label>Новый пароль
                <input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={1024} />
              </label>
              <label>Повторите пароль
                <input name="confirmation" type="password" autoComplete="new-password" required minLength={8} maxLength={1024} />
              </label>
            </> : <label>Email
              <input name="email" type="email" autoComplete="email" required maxLength={254} />
            </label>}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy ? "Подождите…" : resetting ? "Сохранить пароль" : "Отправить ссылку"}
            </button>
          </form>
        )}
        {resetting && !done && <Link className="auth-switch" href={returnTo ? `/forgot-password?returnTo=${encodeURIComponent(returnTo)}` : "/forgot-password"}>Запросить новую ссылку</Link>}
        {onBack ? <button type="button" className="auth-switch" onClick={onBack}>Вернуться ко входу</button> : <Link className="auth-switch" href={loginHref}>{returnTo ? "← В конфигуратор" : done && resetting ? "Войти с новым паролем" : "Вернуться ко входу"}</Link>}
      </section>
    </Wrapper>
  );
}
