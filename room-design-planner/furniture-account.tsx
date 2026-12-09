import { useEffect, useRef, useState } from 'react';
import AccountDropdown from '../app/account-dropdown';
import { AuthModal, type AuthMode, type SignedInUser } from '../app/auth-modal';
import { norrConfiguratorOrigin, roomDesignOrigin } from '../public/in-my-room/handoff.mjs';
import '../app/account-dropdown.css';
import './furniture-account.css';

export function FurnitureAccount({
  t,
  registrationRequest = 0,
}: {
  t: (text: string) => string;
  registrationRequest?: number;
}) {
  const externalAccount = location.origin === norrConfiguratorOrigin;
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const sessionVersion = useRef(0);
  const lastRegistrationRequest = useRef(0);

  useEffect(() => {
    if (externalAccount) return;
    async function refreshSession() {
      const version = ++sessionVersion.current;
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!response.ok) return;
        const { user: currentUser } = await response.json();
        if (version === sessionVersion.current) setUser(currentUser ?? null);
      } catch {
        // Keep the last known state until the next session check.
      }
    }
    void refreshSession();
    const onVisible = () => { if (!document.hidden) void refreshSession(); };
    window.addEventListener('pageshow', refreshSession);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      ++sessionVersion.current;
      window.removeEventListener('pageshow', refreshSession);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [externalAccount]);

  useEffect(() => {
    if (registrationRequest <= lastRegistrationRequest.current) return;
    lastRegistrationRequest.current = registrationRequest;
    ++sessionVersion.current;
    setUser(null);
    setMode('register');
  }, [registrationRequest]);

  useEffect(() => {
    if (dialog && !dialog.open) dialog.showModal();
  }, [dialog]);

  function closeAuth() {
    dialog?.close();
    setMode(null);
  }

  return (
    <div className="furniture-account">
      {externalAccount ? (
        <a className="furniture-account-entry" href={`${roomDesignOrigin}/account#profile`} target="_top">
          {t('Личный кабинет')}
        </a>
      ) : user ? (
        <AccountDropdown user={user} t={t} linkTarget="_top" onSignedOut={() => {
          ++sessionVersion.current;
          setUser(null);
        }} />
      ) : (
        <div className="furniture-account-actions">
          <button className="furniture-account-entry" type="button" onClick={() => setMode('login')}>{t('Войти')}</button>
          <button className="furniture-account-entry" type="button" onClick={() => setMode('register')}>{t('Регистрация')}</button>
        </div>
      )}
      {mode && (
        <dialog
          ref={setDialog}
          className="furniture-auth-dialog"
          aria-label={t(mode === 'register' ? 'Создайте аккаунт' : 'Войдите в аккаунт')}
          onCancel={(event) => {
            event.preventDefault();
            event.stopPropagation();
            closeAuth();
          }}
        >
          <AuthModal
            mode={mode}
            onMode={setMode}
            onClose={closeAuth}
            nativeDialog
            linkTarget="_top"
            t={t}
            onSignedIn={(nextUser) => {
              ++sessionVersion.current;
              setUser(nextUser);
              closeAuth();
            }}
          />
        </dialog>
      )}
    </div>
  );
}
