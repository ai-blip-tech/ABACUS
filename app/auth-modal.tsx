"use client";

import Link from "next/link";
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
  nativeDialog = false, linkTarget, recoveryHref = "/forgot-password", t = (text) => text,
}: {
  mode: AuthMode;
  onMode: (mode: AuthMode) => void;
  onClose: () => void;
  onSignedIn: (user: SignedInUser) => void;
  context?: "default" | "norr-product";
  required?: boolean;
  nativeDialog?: boolean;
  linkTarget?: "_top";
  recoveryHref?: string;
  t?: (text: string) => string;
}) {
  const [regional, setRegional] = useState(false);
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      const response = await accountRequest(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.user) throw new Error(payload.error || "Не удалось продолжить.");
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

  const title = registering ? norrProduct ? "ПРОЙДИТЕ БЫСТРУЮ РЕГИСТРАЦИЮ" : "Создайте аккаунт" : "Войдите в аккаунт";
  const description = registering
    ? norrProduct ? "Чтобы загрузить фото интерьера и примерить выбранный товар." : "Зарегистрируйтесь, чтобы сохранять проекты и генерации."
    : "Введите email и пароль, чтобы продолжить работу.";

  return (
    <div
      className="auth-overlay"
      role={nativeDialog ? undefined : "dialog"}
      aria-modal={nativeDialog ? undefined : true}
      aria-labelledby={nativeDialog ? undefined : titleId}
    >
      <form className={norrProduct ? "auth-card auth-card-compact auth-card-norr" : "auth-card auth-card-compact"} onSubmit={submit}>
        {!required && <button className="auth-close" type="button" aria-label={t("Закрыть")} onClick={onClose}>×</button>}
        <span>{norrProduct ? "ROOM DESIGN × NORR MØBLER" : "ROOM DESIGN"}</span>
        <h2 id={titleId}>{t(title)}</h2>
        <p>{t(description)}</p>
        {registering && <label>{t("Имя")}<input aria-label={t("Имя обязательно")} value={firstName} onChange={(event) => setFirstName(event.target.value)} required autoComplete="given-name" autoFocus /></label>}
        <label>Email<input aria-label={t("Email логин")} type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" autoFocus={!registering} /></label>
        <label>{t("Пароль")}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete={registering ? "new-password" : "current-password"} /></label>
        {registering && regional && <fieldset>
          <legend>{t("Тариф")}</legend>
          <label><input type="radio" name="kind" value="private" checked={kind === "private"} onChange={() => setKind("private")} />{t("Частное лицо")}</label>
          <label><input type="radio" name="kind" value="company" checked={kind === "company"} onChange={() => setKind("company")} />{t("Компания")}</label>
          <label>{t("Фамилия")}<input name="lastName" autoComplete="family-name" maxLength={80} required /></label>
          {kind === "company" && <>
            <label>{t("Телефон")}<input type="tel" name="phone" autoComplete="tel" maxLength={50} required /></label>
            <label>{t("Название компании")}<input name="companyName" autoComplete="organization" maxLength={160} /></label>
          </>}
          <label><input type="checkbox" name="privacyAcknowledged" required /><Link href="/pricing?document=privacy#privacy" target="_blank">{t("Принимаю политику конфиденциальности")}</Link></label>
          <label><input type="checkbox" name="offerAccepted" required /><Link href="/pricing?document=offer#offer" target="_blank">{t("Принимаю публичную оферту")}</Link></label>
          <label><input type="checkbox" name="marketingConsent" />{t("Согласен получать информационно-рекламную рассылку Room Design")}</label>
        </fieldset>}
        {error && <p className="auth-error" role="alert">{t(error)}</p>}
        <button className="auth-submit" disabled={busy}>{t(busy ? "Подождите…" : registering ? "Зарегистрироваться" : "Войти")}</button>
        {!registering && <Link className="auth-switch auth-recovery-link" href={recoveryHref} target={linkTarget}>{t("Забыл пароль")}</Link>}
        <button className="auth-switch" type="button" disabled={busy} onClick={switchMode}>{t(registering ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться")}</button>
      </form>
    </div>
  );
}
