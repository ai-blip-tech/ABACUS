"use client";

import type { CSSProperties, FormEvent, ReactNode } from "react";
import { useEffect, useState } from "react";
import SiteNavigation from "../site-navigation";
import FavoriteList from "../favorites/favorite-list";
import { accountInter } from "./inter";
import "../favorites/favorites.css";
import "./private-dashboard.css";

const tabs = {
  profile: "Профиль", purchase: "Баланс токенов", favorites: "Избранные товары",
  layouts: "Сохранённые планировки", security: "Безопасность",
} as const;
type Tab = keyof typeof tabs;
type Layout = { id: string; name: string; updated: string };
type Quote = { rubles: number };
const number = new Intl.NumberFormat("ru-RU");

export default function PrivateDashboard({ firstName, messages, profile, history, security, balance }:{
  firstName?: string; messages: ReactNode; profile: ReactNode; history: ReactNode; security: ReactNode; balance: number;
}) {
  const [tab, setTab] = useState<Tab>("profile");
  const [layouts, setLayouts] = useState<Layout[]>();
  const [layoutError, setLayoutError] = useState(false);
  const [company, setCompany] = useState(false);
  useEffect(() => {
    function readHash() {
      const value = location.hash.slice(1);
      setTab(value in tabs ? value as Tab : "profile");
    }
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);
  useEffect(() => {
    if (tab !== "layouts") return;
    const controller = new AbortController();
    void fetch("/api/account/porcelain-layouts", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("layouts");
        const result = await response.json();
        if (!controller.signal.aborted) { setLayouts(result); setLayoutError(false); }
      }).catch(() => { if (!controller.signal.aborted) setLayoutError(true); });
    return () => controller.abort();
  }, [tab]);

  return <>
    <SiteNavigation />
    <main className={`rd-private-dashboard favorites-shell ${accountInter.className}`}>
      <h1>Здравствуйте{firstName ? `, ${firstName}` : ""}</h1>
      <nav aria-label="Разделы личного кабинета">
        {Object.entries(tabs).map(([id, label]) => <a key={id} href={`#${id}`} aria-current={tab === id ? "page" : undefined}>{label}</a>)}
      </nav>
      {messages}
      {tab === "profile" && <>
        <section className="rd-private-panel">
          <h2>Тариф «Частное лицо»</h2>
          <p>Начислено 30 бесплатных токенов. Их можно потратить в любое время.</p>
          <ul><li>Каталоги мебельных фабрик</li><li>Личные проекты и AI-инструменты</li><li>Планировщик Room Design</li><li>Докупка токенов</li></ul>
          <button type="button" className="account-primary" aria-expanded={company} onClick={() => setCompany(!company)}>Перейти на тариф «Компания»</button>
          {company && <>
            <p role="status">Регистрация и переход на тариф «Компания» скоро откроются.</p>
            <ul>
              <li>Пять мест для команды</li><li>250 токенов для генераций</li>
              <li>Интерактивные конфигураторы фабрик</li><li>Цены и условия для фабрик</li>
              <li>Брендированные коммерческие предложения для ваших покупателей</li><li>Собственные розничные цены</li>
              <li>Собственная наценка</li><li>Управление командой</li><li>Передача заявок от заказчиков Room Design</li>
            </ul>
          </>}
        </section>
        {profile}
      </>}
      {tab === "purchase" && <><TokenBalance balance={balance} />{history}</>}
      {tab === "favorites" && <section className="favorite-page"><FavoriteList embedded /></section>}
      {tab === "layouts" && <section className="rd-private-panel">
        <h2>Сохранённые планировки</h2>
        {layoutError ? <p role="alert">Не удалось загрузить планировки.</p>
          : !layouts ? <p role="status">Загружаем планировки…</p>
          : layouts.length ? <div className="account-table-wrap"><table><thead><tr><th>Название</th><th>Дата сохранения</th><th></th></tr></thead>
            <tbody>{layouts.map(layout => <tr key={layout.id}><td>{layout.name}</td><td>{new Date(layout.updated).toLocaleString("ru-RU")}</td>
              <td><a href={`/catalog/configurator/porcelain?layout=${encodeURIComponent(layout.id)}`}>Открыть</a></td></tr>)}</tbody></table></div>
          : <p>Здесь пока нет сохранённых планировок.</p>}
      </section>}
      {tab === "security" && security}
    </main>
  </>;
}

function TokenBalance({ balance }: { balance: number }) {
  const [tokens, setTokens] = useState(100);
  const [quote, setQuote] = useState<Quote>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const count = tokens;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/account/payments?quoteTokens=${count}`, { cache: "no-store" });
      if (!response.ok) throw new Error("quote");
      setQuote(await response.json());
    } catch { setError("Не удалось рассчитать стоимость. Попробуйте ещё раз."); }
    finally { setBusy(false); }
  }

  return <section className="rd-private-panel">
    <h2>Текущий баланс</h2><p className="rd-private-balance">{number.format(balance)} токенов</p>
    <h2>Купить токены</h2>
    <form onSubmit={calculate}>
      <label>Количество токенов <output>{tokens}</output>
        <span className="rd-private-slider" style={{"--progress": `${100 * (tokens - 30) / 970}%`} as CSSProperties}>
          <span className="rd-gradient-button" aria-hidden="true" />
          <input type="range" min="30" max="1000" value={tokens} disabled={busy}
            onChange={event => { setTokens(Number(event.target.value)); setQuote(undefined); setError(""); }} />
        </span>
      </label>
      <button type="submit" className="account-primary" disabled={busy}>Рассчитать стоимость</button>
      {error && <p role="alert">{error}</p>}
      {quote && <p role="status">{number.format(quote.rubles)} ₽. Оплата пока недоступна.</p>}
    </form>
  </section>;
}
