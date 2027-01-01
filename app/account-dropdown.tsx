"use client";

import { accountRequest, readRegionalAccounts, regionalAccountAvailable, switchRegionalAccount } from "@/app/regional-account-request";
import { AuthModal } from "./auth-modal";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";

import { useAccountPlacement } from "./account-placement";

type AccountSection = "profile" | "plan" | "purchase" | "tokens" | "renders" | "payments" | "settings" | "security";
type AccountLink = { label: string; href: string; newTab?: boolean; anchor?: AccountSection; feature?: "purchase" | "payments" };

type BrowserAccount = { id: string; firstName: string; lastName: string; position: 0 | 1 };
type AccountUser = {
  email: string;
  firstName: string;
  lastName: string;
  role: "user" | "admin";
  features?: { purchase?: boolean; payments?: boolean };
};

const accountLinks: AccountLink[] = [
  { label: "Личный кабинет", href: "/account#profile", anchor: "profile" },
  { label: "Мои проекты", href: "/#кабинет" },
  { label: "Избранные товары", href: "/favorites", newTab: true },
  { label: "История рендеров", href: "/account#renders", anchor: "renders" },
  { label: "Платежи", href: "/account#payments", anchor: "payments", feature: "payments" },
  { label: "Настройки", href: "/account#settings", anchor: "settings" },
  { label: "Безопасность", href: "/account#security", anchor: "security" },
];

const sectionFromLocation = (): AccountSection => {
  if (typeof window === "undefined") return "profile";
  const hash = window.location.hash.slice(1) as AccountSection;
  return accountLinks.some((item) => item.anchor === hash) ? hash : "profile";
};

export default function AccountDropdown({
  user, studio = false, dashboard = false, linkTarget, onSignedOut, reservePlacement = true, t = (text) => text,
}: {
  user: AccountUser;
  studio?: boolean;
  dashboard?: boolean;
  linkTarget?: "_top";
  onSignedOut?: () => void;
  reservePlacement?: boolean;
  t?: (text: string) => string;
}) {
  useAccountPlacement(reservePlacement);
  const [open, setOpen] = useState(false);
  const [accountGroup, setAccountGroup] = useState<{ eligible: boolean; active: string; accounts: BrowserAccount[] }>();
  const [adding, setAdding] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  const addDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (user.role !== "user" || !regionalAccountAvailable()) return;
    const controller = new AbortController();
    void readRegionalAccounts(controller.signal).then(async response => {
      if (response.ok && !controller.signal.aborted) setAccountGroup(await response.json());
    }).catch(() => {});
    return () => controller.abort();
  }, [user.email, user.role]);
  useEffect(() => {
    if (adding && !addDialog.current?.open) addDialog.current?.showModal();
  }, [adding]);
  const [active, setActive] = useState<AccountSection>("profile");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const focusFirstOnOpen = useRef(false);
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const displayName = fullName || user.email;
  const initials = fullName
    ? fullName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()
    : user.email.slice(0, 2).toUpperCase();
  const currentSlot = accountGroup?.accounts.find(account => account.id === accountGroup.active);
  const otherSlot = accountGroup?.accounts.find(account => account.id !== accountGroup.active);
  async function switchToOther() {
    if (!otherSlot) return;
    setSwitchError(false);
    try {
      const response = await switchRegionalAccount(otherSlot.id);
      if (!response.ok) throw new Error();
      location.reload();
    } catch { setSwitchError(true); setOpen(true); }
  }
  const visibleLinks = accountLinks.filter((item) => !item.feature || user.features?.[item.feature] !== false);

  useEffect(() => {
    const syncLocation = () => setActive(sectionFromLocation());
    syncLocation();
    window.addEventListener("hashchange", syncLocation);
    window.addEventListener("popstate", syncLocation);
    return () => {
      window.removeEventListener("hashchange", syncLocation);
      window.removeEventListener("popstate", syncLocation);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    if (focusFirstOnOpen.current) requestAnimationFrame(() => firstLinkRef.current?.focus());
    focusFirstOnOpen.current = false;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, [open]);

  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    focusFirstOnOpen.current = event.detail === 0 && !open;
    setOpen((value) => !value);
  };

  const toggleWithKeyboard = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    focusFirstOnOpen.current = !open;
    setOpen((value) => !value);
  };

  const logout = async () => {
    const response = await accountRequest("/api/auth/logout", { method: "POST" });
    if (!response.ok) return;
    if (onSignedOut) onSignedOut();
    else window.location.replace("/");
  };

  const rootClassName = studio ? "account-dropdown studio-account-dropdown" : dashboard ? "account-dropdown dashboard-account-dropdown" : "account-dropdown";
  const triggerClassName = studio ? "account-trigger studio-account-trigger" : dashboard ? "account-trigger dashboard-account-trigger" : "account-trigger";

  return <div className={rootClassName} ref={rootRef}>
    <button
      ref={triggerRef}
      className={triggerClassName}
      type="button"
      aria-label={`${t("Меню пользователя")}: ${displayName}`}
      aria-haspopup="true"
      aria-controls="account-profile-menu"
      aria-expanded={open}
      onClick={toggle}
      onKeyDown={toggleWithKeyboard}
    >
      <span className="account-trigger-avatar" data-account-slot={currentSlot?.position} aria-hidden="true">{initials}</span>
      {!studio && <span className="account-trigger-copy"><b title={displayName}>{displayName}</b></span>}
      {!studio && <span className="account-trigger-chevron" aria-hidden="true">⌄</span>}
    </button>
    {otherSlot && <button type="button" className="account-secondary-avatar" data-account-slot={otherSlot.position}
      aria-label={`Переключиться на ${[otherSlot.firstName, otherSlot.lastName].filter(Boolean).join(" ")}`}
      onClick={() => void switchToOther()}>{[otherSlot.firstName, otherSlot.lastName].map(part => part?.[0]).join("").toUpperCase()}</button>}
    {adding && <dialog ref={addDialog} className="site-account-dialog" aria-label="Войти в другой аккаунт"
      onCancel={event => { event.preventDefault(); setAdding(false); }}>
      <AuthModal nativeDialog mode="login" addAccount onMode={() => {}} onClose={() => setAdding(false)}
        onSignedIn={() => location.reload()} />
    </dialog>}
    {open && <section id="account-profile-menu" className="account-dropdown-card" aria-label={t("Навигация по аккаунту")}>
      <div className="account-dropdown-user">
        <span aria-hidden="true">{initials}</span>
        <div><b title={displayName}>{displayName}</b><small title={user.email}>{user.email}</small></div>
      </div>
      <div className="account-dropdown-divider"/>
      <nav aria-label={t("Разделы аккаунта")}>{visibleLinks.map((item, index) => <a
        key={item.href}
        ref={index === 0 ? firstLinkRef : undefined}
        href={item.href}
        target={item.newTab ? "_blank" : linkTarget}
        rel={item.newTab ? "noopener" : undefined}
        aria-current={item.anchor && active === item.anchor ? "page" : undefined}
        onClick={() => { if (item.anchor) setActive(item.anchor); setOpen(false); }}
      ><b>{t(item.label)}</b></a>)}</nav>
      {user.role === "admin" && <><div className="account-dropdown-divider account-dropdown-admin-divider"/><a className="account-dropdown-admin" href="/admin" target={linkTarget} onClick={() => setOpen(false)}>{t("Админ-панель")}</a></>}
      <div className="account-dropdown-divider account-dropdown-logout-divider"/>
      {switchError && <p role="alert">Не удалось переключить аккаунт.</p>}
      {accountGroup?.eligible && !otherSlot && <button type="button" className="account-dropdown-add"
        onClick={() => { setOpen(false); setAdding(true); }}>Войти в другой аккаунт</button>}
      <button className="account-dropdown-logout" type="button" onClick={() => void logout()}><b>{t("Выйти")}</b></button>
    </section>}
  </div>;
}
