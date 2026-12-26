import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AuthModal, type AuthMode, type SignedInUser } from '../app/auth-modal';
import { accountInitial, configuratorAccountReturnPath, isNorrConfiguratorHost } from '../lib/configurator-account';
import './furniture-account.css';

export function FurnitureAccount({
  t,
  registrationRequest = 0,
  configurator = false,
  renderSignedIn,
}: {
  t: (text: string) => string;
  registrationRequest?: number;
  configurator?: boolean;
  renderSignedIn?: (user: SignedInUser) => ReactNode;
}) {
  const norr = isNorrConfiguratorHost(location.host);
  let returnTo: string | null = null;
  if (configurator) {
    try {
      const page = window.top?.location ?? location;
      returnTo = configuratorAccountReturnPath(page.pathname + page.search + page.hash, norr);
    } catch {
      // An external embed cannot supply a same-origin return address.
    }
  }
  const accountQuery = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const sessionVersion = useRef(0);
  const lastRegistrationRequest = useRef(0);

  useEffect(() => {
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
  }, []);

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
      {user ? renderSignedIn?.(user) ?? (
        <a className="furniture-account-entry furniture-account-avatar"
          href={`/account${accountQuery}#profile`} target="_top" aria-label={t('Личный кабинет')} title={t('Личный кабинет')}>
          {accountInitial(user.firstName)}
        </a>
      ) : (
        <button className="furniture-account-entry" type="button" onClick={() => setMode('login')}>{t('Войти')}</button>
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
            recoveryHref={`/forgot-password${accountQuery}`}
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
