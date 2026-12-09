"use client";

import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import AccountDropdown from "./account-dropdown";
import { AccountPlacementContext, useAccountPlacement } from "./account-placement";
import { AuthModal, type AuthMode, type SignedInUser } from "./auth-modal";

export const accountSignedInEvent = "roomdesign:account-signed-in";

export function SiteAccountControl({
  floating = false, guestAction, onLogin, onSignedIn,
}: {
  floating?: boolean;
  guestAction?: ReactNode;
  onLogin?: () => void;
  onSignedIn?: (user: SignedInUser) => void;
}) {
  useAccountPlacement(!floating);
  const [user, setUser] = useState<SignedInUser | null>();
  const [mode, setMode] = useState<AuthMode | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    function readSession() {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      void fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
        .then(async (response) => response.ok ? response.json() : { user: null })
        .then((payload: { user?: SignedInUser | null }) => {
          if (!controller.signal.aborted) setUser(payload.user ?? null);
        })
        .catch(() => {
          if (!controller.signal.aborted) setUser((current) => current ?? null);
        });
    }
    function applySignIn(event: Event) {
      request.current?.abort();
      setUser((event as CustomEvent<SignedInUser>).detail);
    }
    readSession();
    window.addEventListener("pageshow", readSession);
    window.addEventListener(accountSignedInEvent, applySignIn);
    return () => {
      request.current?.abort();
      window.removeEventListener("pageshow", readSession);
      window.removeEventListener(accountSignedInEvent, applySignIn);
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (mode && element && !element.open) element.showModal();
  }, [mode]);

  function close() {
    dialog.current?.close();
    setMode(null);
  }

  function signIn(nextUser: SignedInUser) {
    request.current?.abort();
    setUser(nextUser);
    close();
    window.dispatchEvent(new CustomEvent(accountSignedInEvent, { detail: nextUser }));
    onSignedIn?.(nextUser);
  }

  return (
    <div className={floating ? "site-account site-account-floating" : "site-account"}>
      {user ? <AccountDropdown user={user} reservePlacement={false} /> : user === null ? <>
        <button type="button" className="site-account-login" onClick={onLogin ?? (() => setMode("login"))}>Войти</button>
        <button type="button" className="site-account-register" onClick={() => setMode("register")}>Регистрация</button>
        {guestAction}
      </> : null}
      {mode && createPortal(
        <dialog
          ref={dialog}
          className="site-account-dialog"
          aria-label={mode === "register" ? "Создайте аккаунт" : "Войдите в аккаунт"}
          onCancel={(event) => { event.preventDefault(); close(); }}
        >
          <AuthModal mode={mode} onMode={setMode} onClose={close} onSignedIn={signIn} nativeDialog />
        </dialog>,
        document.body,
      )}
    </div>
  );
}

function FallbackAccountControl({ occupied }: { occupied: boolean }) {
  const pathname = usePathname();
  const [topLevel, setTopLevel] = useState(false);
  useEffect(() => { setTopLevel(window.self === window.top); }, []);

  // These routes embed a self-contained configurator header with its own account control.
  if (!topLevel || occupied || pathname.startsWith("/catalog/configurator/") || pathname.startsWith("/embed/")) return null;
  return <SiteAccountControl floating />;
}

export function SiteAccountProvider({ children }: { children: ReactNode }) {
  const [placements, setPlacements] = useState(0);
  const reserve = useCallback(() => {
    setPlacements((count) => count + 1);
    return () => setPlacements((count) => count - 1);
  }, []);
  return (
    <AccountPlacementContext.Provider value={reserve}>
      {children}
      <Suspense fallback={null}><FallbackAccountControl occupied={placements > 0} /></Suspense>
    </AccountPlacementContext.Provider>
  );
}
