"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { MIN_PURCHASE_TOKENS, quotePrivateTokens, TOKEN_DISCOUNT_TIERS } from "@/lib/private-token-quote";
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
const number = new Intl.NumberFormat("ru-RU");
const money = new Intl.NumberFormat("ru-RU", {
  style: "currency", currency: "RUB", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const formatKopecks = (kopecks: number) => money.format(kopecks / 100);
const tokenPlural = new Intl.PluralRules("ru-RU");
const tokenUnits: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "токен", few: "токена" };

export default function PrivateDashboard({ firstName, phone, messages, profile, history, security, balance }:{
  firstName?: string; phone?: string; messages: ReactNode; profile: ReactNode; history: ReactNode; security: ReactNode; balance: number;
}) {
  const [tab, setTab] = useState<Tab>("profile");
  const [layouts, setLayouts] = useState<Layout[]>();
  const [layoutError, setLayoutError] = useState(false);
  const [company, setCompany] = useState(false);
  const companyTrigger = useRef<HTMLButtonElement>(null);
  const applicationHeading = useRef<HTMLHeadingElement>(null);

  function focusCompanyApplication() {
    const heading = applicationHeading.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }

  function openCompanyApplication() {
    if (company) focusCompanyApplication();
    else setCompany(true);
  }

  useEffect(() => {
    if (company) focusCompanyApplication();
  }, [company]);
  useEffect(() => {
    function readHash() {
      const value = location.hash.slice(1);
      setTab(Object.hasOwn(tabs, value) ? value as Tab : "profile");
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

  return <div className="favorites-shell rd-private-shell">
    <SiteNavigation />
    <main className={`rd-private-dashboard ${accountInter.className}`}>
      <h1>Здравствуйте{firstName ? `, ${firstName}` : ""}</h1>
      <nav className="rd-private-tabs" aria-label="Разделы личного кабинета">
        {Object.entries(tabs).map(([id, label]) => <a key={id} href={`#${id}`} aria-current={tab === id ? "page" : undefined}>{label}</a>)}
      </nav>
      {messages}
      {tab === "profile" && <>
        <section className="rd-private-panel rd-private-tariff">
          <small>Тариф</small>
          <h2>Частное лицо</h2>
          <p>Бесплатный тариф для одного пользователя. Верификация не требуется.</p>
          <p>Начислено 30 бесплатных токенов. Их можно потратить в любое время.</p>
          <ul><li>Каталоги мебельных фабрик</li><li>Личные проекты и AI-инструменты</li><li>Планировщик Room Design</li></ul>
          <button ref={companyTrigger} type="button" className="account-primary" aria-expanded={company} aria-controls={company ? "rd-company-upgrade" : undefined}
            onClick={openCompanyApplication}>Перейти на тариф «Компания»</button>
        </section>
        {profile}
        {company && (
          <section className="rd-private-panel rd-private-company" id="rd-company-upgrade" aria-labelledby="rd-company-upgrade-title">
            <h2 ref={applicationHeading} id="rd-company-upgrade-title" tabIndex={-1}>Заявка на тариф «Компания»</h2>
            <p>Заполните данные для собеседования. После согласования мы переведём ваш аккаунт на тариф «Компания».</p>
            <form className="account-form rd-private-company-form" onSubmit={event => event.preventDefault()}>
              <label>Название компании<input name="company" autoComplete="organization" maxLength={100} required /></label>
              <label>Телефон для связи<input name="phone" type="tel" autoComplete="tel" defaultValue={phone || ""} maxLength={50} required /></label>
              <label>Должность<input name="job" autoComplete="organization-title" maxLength={100} /></label>
              <div className="account-form-actions rd-private-company-actions">
                <button type="submit" className="account-primary" disabled>Отправить на согласование</button>
                <button type="button" className="rd-private-company-cancel" onClick={() => {
                  setCompany(false);
                  companyTrigger.current?.focus();
                }}>Отмена</button>
                <p>Отправка заявок пока недоступна.</p>
              </div>
            </form>
            <div className="rd-private-company-benefits">
              <h3>Что добавляет тариф «Компания»</h3>
              <ul>
                <li>Пять мест для команды, 250 токенов для генераций</li>
                <li>Интерактивные конфигураторы фабрик</li>
                <li>Цены и условия для фабрик</li>
                <li>Брендированные коммерческие предложения для ваших покупателей</li>
                <li>Собственные розничные цены</li>
                <li>Собственная наценка</li>
                <li>Управление командой</li>
                <li>Передача заявок от заказчиков Room Design</li>
              </ul>
            </div>
          </section>
        )}
      </>}
      {tab === "purchase" && <><TokenBalance balance={balance} />{history}</>}
      {tab === "favorites" && <section className="favorite-page"><FavoriteList embedded /></section>}
      {tab === "layouts" && <section className="rd-private-panel">
        <h2>Сохранённые планировки</h2>
        <p>Планировки пола и стен</p>
        {layoutError ? <p role="alert">Не удалось загрузить планировки.</p>
          : !layouts ? <p role="status">Загружаем планировки…</p>
          : layouts.length ? <div className="account-table-wrap"><table><thead><tr><th>Название</th><th>Последнее сохранение</th><th>Действие</th></tr></thead>
            <tbody>{layouts.map(layout => <tr key={layout.id}><td>{layout.name}</td><td>{new Date(layout.updated).toLocaleString("ru-RU")}</td>
              <td><a href={`/catalog/configurator/porcelain?layout=${encodeURIComponent(layout.id)}`}>Открыть</a></td></tr>)}</tbody></table></div>
          : <p>Здесь пока нет сохранённых планировок.</p>}
      </section>}
      {tab === "security" && security}
    </main>
  </div>;
}

function TokenBalance({ balance }: { balance: number }) {
  const [quantity, setQuantity] = useState("100");
  const [paymentError, setPaymentError] = useState(false);
  const tokens = Number(quantity);
  const quote = quotePrivateTokens(tokens);
  const sliderMax = Math.max(1000, quote?.quantity ?? 0);
  const sliderValue = quote?.quantity ?? MIN_PURCHASE_TOKENS;
  const progress = 100 * (sliderValue - MIN_PURCHASE_TOKENS) / (sliderMax - MIN_PURCHASE_TOKENS);
  const nextTier = TOKEN_DISCOUNT_TIERS.find(tier => tier.quantity > tokens);
  const nextQuote = nextTier ? quotePrivateTokens(nextTier.quantity) : null;
  const unit = tokenUnits[tokenPlural.select(balance)] ?? "токенов";

  function updateQuantity(value: string) {
    setQuantity(value);
    setPaymentError(false);
  }

  return <>
    <section className="rd-private-panel">
      <h2>Текущий баланс</h2>
      <p className="rd-private-balance"><strong>{number.format(balance)}</strong> {unit}</p>
    </section>
    <section className="rd-private-panel">
      <h2>Купить токены</h2>
      <form className="rd-private-token-form" onSubmit={event => {
        event.preventDefault();
        if (quote) setPaymentError(true);
      }}>
        <label className="rd-private-token-quantity">Количество токенов
          <input type="number" min={MIN_PURCHASE_TOKENS} step="1" required value={quantity}
            onChange={event => updateQuantity(event.target.value)} />
        </label>
        <div className="rd-private-slider" style={{ "--progress": `${progress}%` } as CSSProperties}>
          <span className="rd-gradient-button" aria-hidden="true" />
          <input type="range" aria-label="Выбрать количество токенов" min={MIN_PURCHASE_TOKENS} max={sliderMax} value={sliderValue}
            onChange={event => updateQuantity(event.target.value)} />
        </div>
        <div className="rd-private-token-tiers" aria-label="Объёмы со скидкой">
          {TOKEN_DISCOUNT_TIERS.slice(1).map(tier => (
            <button key={tier.quantity} type="button" aria-pressed={quote?.quantity === tier.quantity}
              onClick={() => updateQuantity(String(tier.quantity))}>
              {number.format(tier.quantity)} · −{tier.discount}%
            </button>
          ))}
        </div>
        {quote ? <div className="rd-private-token-quote" aria-live="polite">
          <dl>
            <div><dt>За токен</dt><dd>{formatKopecks(quote.unitKopecks)}</dd></div>
            <div><dt>Скидка</dt><dd>{quote.discount}%</dd></div>
            <div><dt>Экономия</dt><dd>{formatKopecks(quote.savingsKopecks)}</dd></div>
            <div className="rd-private-token-total"><dt>Итого</dt><dd>{formatKopecks(quote.totalKopecks)}</dd></div>
          </dl>
          {nextQuote && nextQuote.totalKopecks <= quote.totalKopecks && (
            <button type="button" className="rd-private-company-cancel" onClick={() => updateQuantity(String(nextQuote.quantity))}>
              {number.format(nextQuote.quantity)} токенов за {formatKopecks(nextQuote.totalKopecks)}
            </button>
          )}
        </div> : <p role="status">Введите целое количество токенов от {MIN_PURCHASE_TOKENS}.</p>}
        <button type="submit" className="rd-private-checkout rd-gradient-button" disabled={!quote}>Перейти к оплате</button>
        {paymentError && <p className="rd-private-payment-error" role="alert">Оплата токенов пока недоступна.</p>}
      </form>
    </section>
  </>;
}
