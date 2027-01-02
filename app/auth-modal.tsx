"use client";

import Link from "next/link";
import PasswordRecoveryForm from "./password-recovery-form";
import { accountRequest, regionalAccountAvailable } from "./regional-account-request";
import { useEffect, useId, useState, type FormEvent } from "react";

export type AuthMode = "register" | "login";

export type SignedInUser = {
  id: string;
  email: string;
  role: "user" | "admin";
  firstName: string;
  lastName: string;
  phone: string;
  companyRole: string;
  features?: { purchase?: boolean; payments?: boolean };
};

export function AuthModal({
  mode, onMode, onClose, onSignedIn, context = "default", required = false,
  nativeDialog = false, addAccount = false, linkTarget, recoveryHref = "/forgot-password", t = (text) => text,
}: {
  mode: AuthMode;
  onMode: (mode: AuthMode) => void;
  onClose: () => void;
  onSignedIn: (user: SignedInUser) => void;
  context?: "default" | "norr-product";
  required?: boolean;
  nativeDialog?: boolean;
  addAccount?: boolean;
  linkTarget?: "_top";
  recoveryHref?: string;
  t?: (text: string) => string;
}) {
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [regional, setRegional] = useState(false);
  const [yandexEnabled, setYandexEnabled] = useState(false);
  const [kind, setKind] = useState("private");
  useEffect(() => setRegional(regionalAccountAvailable()), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const registering = mode === "register";
  const norrProduct = context === "norr-product";
  const showModeTabs = regional && !norrProduct && !addAccount;
  const companyComingSoon = registering && regional && kind === "company";
  useEffect(() => {
    if (!regional || norrProduct) return;
    const origin = process.env.NEXT_PUBLIC_ROOM_DESIGN_REGIONAL_ACCOUNT_ORIGIN;
    if (!origin) return;
    const controller = new AbortController();
    void fetch(origin + "/api/auth/yandex/status", {
      cache: "no-store", signal: controller.signal,
    }).then(response => response.ok ? response.json() : null).then(result => {
      if (!controller.signal.aborted) setYandexEnabled(result?.enabled === true && (!addAccount || result?.addAccount === true));
    }).catch(() => {});
    return () => controller.abort();
  }, [regional, norrProduct, addAccount]);

  function startYandex() {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/auth/yandex/start";
    form.target = "_top";
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "kind";
    input.value = addAccount ? "private-add" : "private";
    form.append(input);
    document.body.append(form);
    form.submit();
    form.remove();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (companyComingSoon) return;
    setBusy(true);
    setError("");
    try {
      const fields = new FormData(event.currentTarget);
      const body = registering ? {
        email, password, firstName, ...(regional && {
          kind, lastName: fields.get("lastName"), phone: fields.get("phone") ?? "",
          companyName: fields.get("companyName") ?? "",
          privacyAcknowledged: fields.has("privacyAcknowledged"), offerAccepted: fields.has("offerAccepted"),
          marketingConsent: fields.has("marketingConsent"),
        }),
      } : { email, password };
      const response = await accountRequest(`/api/auth/${addAccount ? "add-account" : mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.user) throw new Error(payload.error || "Не удалось продолжить.");
      if (registering && regional && !norrProduct) {
        window.location.assign("/account");
        return;
      }
      onSignedIn(payload.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось продолжить.");
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setError("");
    onMode(registering ? "login" : "register");
  }

  const title = addAccount ? "Войти в другой аккаунт" : registering ? norrProduct ? "ПРОЙДИТЕ БЫСТРУЮ РЕГИСТРАЦИЮ" : "Создайте аккаунт" : "Войдите в аккаунт";
  const description = registering
    ? norrProduct ? "Чтобы загрузить фото интерьера и примерить выбранный товар." : "Зарегистрируйтесь, чтобы сохранять проекты и генерации."
    : "Введите email и пароль, чтобы продолжить работу.";

  return (
    <div
      className="auth-overlay"
      role={nativeDialog ? undefined : "dialog"}
      aria-modal={nativeDialog ? undefined : true}
      aria-labelledby={nativeDialog || recoveryOpen ? undefined : titleId}
    >
      {recoveryOpen ? <PasswordRecoveryForm mode="request" onBack={() => setRecoveryOpen(false)} /> : (
        <form className={norrProduct ? "auth-card auth-card-compact auth-card-norr" : "auth-card auth-card-compact auth-card-room-design"} onSubmit={submit}>
          {!required && <button className="auth-close" type="button" aria-label={t("Закрыть")} onClick={onClose}>×</button>}
          {norrProduct && <span>ROOM DESIGN × NORR MØBLER</span>}
          <h2 id={titleId} className={showModeTabs ? "auth-form-heading" : undefined}>{t(title)}</h2>
          {!showModeTabs && <p>{t(description)}</p>}
          {showModeTabs && (
            <div className="auth-mode-tabs" role="group" aria-label={t("Вход и регистрация")}>
              <button type="button" aria-pressed={!registering} disabled={busy} onClick={registering ? switchMode : undefined}>{t("Вход")}</button>
              <button type="button" aria-pressed={registering} disabled={busy} onClick={!registering ? switchMode : undefined}>{t("Регистрация")}</button>
            </div>
          )}

          {registering && regional && (
            <fieldset className="auth-account-kind">
              <legend>{t("Тип аккаунта")}</legend>
              <div className="auth-account-options">
                <label><input type="radio" name="kind" value="private" checked={kind === "private"} onChange={() => setKind("private")} />{t("Частное лицо")}</label>
                <label><input type="radio" name="kind" value="company" checked={kind === "company"} onChange={() => setKind("company")} />{t("Компания")}</label>
              </div>
            </fieldset>
          )}
          {companyComingSoon ? <p className="auth-company-notice" role="status">{t("Регистрация компаний скоро откроется.")}</p> : (
            <>
              {registering && (
                <div className="auth-name-grid">
                  <label>{t("Имя")}<input aria-label={t("Имя обязательно")} value={firstName} onChange={(event) => setFirstName(event.target.value)} required autoComplete="given-name" /></label>
                  {regional && <label>{t("Фамилия")}<input name="lastName" autoComplete="family-name" maxLength={80} required /></label>}
                </div>
              )}
              <label>{norrProduct ? "Email" : t("Электронная почта (логин)")}<input aria-label={t("Email логин")} type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" /></label>
              <label>{t(registering && !norrProduct ? "Пароль от 8 символов" : "Пароль")}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete={registering ? "new-password" : "current-password"} /></label>
              {registering && regional && (
                <fieldset className="auth-consents" aria-label={t("Согласия при регистрации")}>
                  <label><input type="checkbox" name="privacyAcknowledged" required aria-labelledby={`${titleId}-privacy`} /><Link id={`${titleId}-privacy`} href="/pricing?document=privacy#privacy" target="_blank">{t("Принимаю политику конфиденциальности")}</Link></label>
                  <label><input type="checkbox" name="offerAccepted" required aria-labelledby={`${titleId}-offer`} /><Link id={`${titleId}-offer`} href="/pricing?document=offer#offer" target="_blank">{t("Принимаю публичную оферту")}</Link></label>
                  <label><input type="checkbox" name="marketingConsent" />{t("Согласен получать информационно-рекламную рассылку Room Design")}</label>
                </fieldset>
              )}
              {error && <p className="auth-error" role="alert">{t(error)}</p>}
              <div className="auth-actions">
                <button type="submit" className={regional ? "auth-submit rd-gradient-button" : "auth-submit"} disabled={busy}>
                  {t(busy ? "Подождите…" : registering ? "Создать аккаунт" : "Войти")}
                  {!norrProduct && <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h17m-6-6 6 6-6 6" /></svg>}
                </button>
                {yandexEnabled && kind === "private" && (
                  <button className="auth-yandex" type="button" onClick={startYandex} disabled={busy}>
                    <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false"><path fill="currentColor" d="M24.7406 33.9778H29.0888V9.04445H22.7591C16.3928 9.04445 13.0537 12.303 13.0537 17.1176C13.0537 21.2731 15.2186 23.6164 19.0531 26.1609L21.3831 27.6987L18.3926 25.1907L12.4666 33.9778H17.1817L23.5113 24.5317L21.3097 23.0672C18.6494 21.2731 17.3468 19.8818 17.3468 16.8613C17.3468 14.2069 19.2182 12.4128 22.7775 12.4128H24.7222V33.9778H24.7406Z" /></svg>
                    <span>Войти с Яндекс ID</span>
                  </button>
                )}
              </div>
            </>
          )}
          {!addAccount && !registering && (norrProduct || linkTarget
            ? <Link className="auth-switch auth-recovery-link" href={recoveryHref} target={linkTarget}>{t("Забыл пароль")}</Link>
            : <button type="button" className="auth-switch auth-recovery-link" onClick={() => setRecoveryOpen(true)}>{t("Забыл пароль")}</button>)}
          {!addAccount && !showModeTabs && <button className="auth-switch" type="button" disabled={busy} onClick={switchMode}>{t(registering ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться")}</button>}
        </form>
      )}
    </div>
  );
}
