"use client";

import { useEffect, useRef, useState } from "react";

export default function YandexSignInPage() {
  const started = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(location.hash.slice(1));
    const ticket = params.get("ticket"), yandexState = params.get("state");
    history.replaceState(null, "", location.pathname);
    if (!ticket || !yandexState) { setFailed(true); return; }
    void fetch("/api/auth/regional-session", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket, yandexState }), cache: "no-store",
    }).then(response => {
      if (response.ok) location.replace("/account");
      else setFailed(true);
    }).catch(() => setFailed(true));
  }, []);
  return <main>
    <h1>Вход через Яндекс ID</h1>
    {failed ? <p role="alert">Сеанс входа истёк. <a href="/?auth=login">Войти ещё раз</a></p> : <p role="status">Открываем ваш аккаунт…</p>}
  </main>;
}
