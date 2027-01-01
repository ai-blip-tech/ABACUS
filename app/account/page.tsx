"use client";

import { accountRequest } from "@/app/regional-account-request";
/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect, @next/next/no-html-link-for-pages, @next/next/no-img-element */

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AccountDropdown from "../account-dropdown";
import { useAccountPlacement } from "../account-placement";
import { SiteAccountControl } from "../site-account";
import { configuratorAccountReturnPath, isNorrConfiguratorHost } from "@/lib/configurator-account";
import "../account-dropdown.css";
import "./account.css";
import PrivateDashboard from "./private-dashboard";

type Data = Record<string, any>;
type SectionId = "profile" | "plan" | "purchase" | "tokens" | "renders" | "payments" | "settings" | "security";

const nf = new Intl.NumberFormat("ru-RU");
const when = (value?: string, withTime = false) => value ? new Intl.DateTimeFormat("ru-RU", withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(new Date(value)) : "—";
const nav: Array<{ id: SectionId; label: string; eyebrow: string; title: string; subtitle: string }> = [
  { id: "profile", label: "Профиль", eyebrow: "01 / ЛИЧНЫЙ КАБИНЕТ", title: "Здравствуйте", subtitle: "Глобальный профиль Room Design, тарифы и операции с токенами." },
  { id: "plan", label: "Тариф и токены", eyebrow: "01 / ТАРИФ", title: "Ваш тариф и токены", subtitle: "Условия тарифа, баланс и расчётная стоимость операций." },
  { id: "purchase", label: "Купить токены", eyebrow: "01 / ПОПОЛНЕНИЕ", title: "Токены для новых идей", subtitle: "Выберите доступный объём пополнения." },
  { id: "tokens", label: "История токенов", eyebrow: "01 / ИСТОРИЯ", title: "Движение токенов", subtitle: "Расчётная история AI-операций и изменений баланса." },
  { id: "renders", label: "История рендеров", eyebrow: "01 / ВИЗУАЛИЗАЦИИ", title: "История рендеров", subtitle: "Все сохранённые результаты и операции в одном месте." },
  { id: "payments", label: "Платежи", eyebrow: "01 / ПЛАТЕЖИ", title: "Платежи", subtitle: "История доступных платёжных операций." },
  { id: "settings", label: "Настройки", eyebrow: "01 / НАСТРОЙКИ", title: "Настройки аккаунта", subtitle: "Персональные параметры работы с Room Design." },
  { id: "security", label: "Безопасность", eyebrow: "01 / БЕЗОПАСНОСТЬ", title: "Безопасность", subtitle: "Способы входа и защита аккаунта." },
];

const roleName = (role?: string) => ({ member: "Участник", admin: "Администратор", owner: "Владелец" }[role || ""] || "Участник");
const operationName = (type?: string) => ({ purchase: "Пополнение", generation: "AI-операция", refund: "Возврат", transfer_in: "Перевод получен", transfer_out: "Перевод отправлен", subscription_credit: "Тарифное начисление", correction: "Корректировка", generate: "Создание визуализации" }[type || ""] || "Операция");

export default function AccountPage() {
  useAccountPlacement();
  const router = useRouter();
  const [data, setData] = useState<Data>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [passwordCodeSent, setPasswordCodeSent] = useState(false);
  const [google, setGoogle] = useState(false);
  const [norr, setNorr] = useState(false);
  const [configuratorHref, setConfiguratorHref] = useState<string | null>(null);
  const [active, setActive] = useState<SectionId>("profile");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  const load = async () => {
    const names = ["profile", "tokens", "plan", "token-history", "generations", "payments"];
    const responses = await Promise.all(names.map((name) => accountRequest(`/api/account/${name}`)));
    if (responses.some((response) => response.status === 401)) throw new Error("Войдите в Room Design, чтобы открыть личный кабинет.");
    if (responses.some((response) => !response.ok)) throw new Error("Не удалось загрузить данные кабинета.");
    setData(Object.assign({}, ...await Promise.all(responses.map((response) => response.json()))));
  };

  useEffect(() => {
    const isNorr = isNorrConfiguratorHost(location.host);
    setNorr(isNorr);
    const returnTo = new URLSearchParams(location.search).get("returnTo");
    setConfiguratorHref(configuratorAccountReturnPath(returnTo, isNorr) ?? (isNorr ? "/" : null));
    const syncHash = () => {
      const id = window.location.hash.slice(1) as SectionId;
      setActive(nav.some((item) => item.id === id) ? id : "profile");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    void load().catch((reason) => setError(reason instanceof Error ? reason.message : "Не удалось загрузить кабинет."));
    if (!isNorr) void fetch("/api/auth/google/status").then((r) => r.json()).then((v) => setGoogle(Boolean(v.enabled))).catch(() => undefined);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); menuButton.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const homeHref = configuratorHref ?? "/";
  const logout = async () => {
    const response = await accountRequest("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      setError("Не удалось выйти. Попробуйте ещё раз.");
      return;
    }
    if (configuratorHref) window.location.replace(configuratorHref);
    else router.replace("/");
  };
  const profileName = [data.profile?.first_name, data.profile?.last_name].filter(Boolean).join(" ");
  const current = nav.find((item) => item.id === active) || nav[0];
  const title = active === "profile" ? `Здравствуйте${data.profile?.first_name ? `, ${data.profile.first_name}` : ""}` : current.title;
  const userForDropdown = useMemo(() => data.profile ? ({ email: data.profile.email, firstName: data.profile.first_name || "", lastName: data.profile.last_name || "", role: data.profile.global_role === "admin" ? "admin" as const : "user" as const }) : null, [data.profile]);

  const choose = (id: SectionId) => { setActive(id); setMenuOpen(false); window.history.replaceState(null, "", `#${id}`); };
  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const response = await accountRequest("/api/account/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firstName: form.get("firstName"), lastName: form.get("lastName"), phone: form.get("phone"), companyRole: form.get("companyRole") }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return setError(result.error || "Не удалось сохранить профиль.");
    await load(); setNotice("Изменения сохранены.");
  };
  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setNotice("");
    const passwordForm = event.currentTarget;
    const form = new FormData(passwordForm);
    const currentPassword = String(form.get("currentPassword") || "");
    const newPassword = String(form.get("newPassword") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");
    if (newPassword !== confirmPassword) return setError("Новые пароли не совпадают.");
    const privateAccount = data.plan?.code === "private";
    const mode = passwordCodeSent ? "confirm" : "request";
    const payload = privateAccount ? (mode === "request" ? { mode, currentPassword }
      : { mode, currentPassword, newPassword, code: form.get("code") }) : { currentPassword, newPassword };
    const response = await accountRequest("/api/account/password", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return setError(result.error || "Не удалось изменить пароль.");
    if (privateAccount && !passwordCodeSent) {
      setPasswordCodeSent(true); setNotice("Код подтверждения отправлен на электронную почту.");
      return;
    }
    passwordForm.reset(); setPasswordCodeSent(false); setNotice("Пароль изменён.");
    if (privateAccount) router.replace("/?auth=login");
  };

  if (!data.profile && !error) return <AccountLoading homeHref={homeHref}/>;
  if (!data.profile) return <main className="account-shell account-solo"><section className="account-signin"><span className="account-kicker">ROOM DESIGN</span><h1>Личный кабинет</h1><p>{error}</p><SiteAccountControl onSignedIn={()=>void load().catch((reason)=>setError(reason instanceof Error?reason.message:"Не удалось загрузить кабинет."))}/>{google && <a className="secondary" href="/api/auth/google">Продолжить с Google</a>}{configuratorHref && <a className="secondary" href={configuratorHref}>← В конфигуратор</a>}</section></main>;

  if (!norr && data.plan?.code === "private") return <PrivateDashboard
    firstName={data.profile.first_name}
    phone={data.profile.phone}
    messages={<>{error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}</>}
    profile={<SettingsSection profile={data.profile} onSubmit={saveProfile} privateAccount />}
    history={<TokenHistory rows={data.transactions || []} title="История" detailed />}
    security={<SecuritySection identities={data.identities || []} onSubmit={changePassword} passwordCodeSent={passwordCodeSent}/>}
    balance={Number(data.account?.balance || 0)} />;

  return <main className="account-shell">
    <div className="account-menu-trigger"><a className="room-design-wordmark" href={homeHref} aria-label={configuratorHref ? "В конфигуратор" : "ROOM DESIGN — на главную"} style={{color:"inherit",fontSize:23,textDecoration:"none"}}>ROOM DESIGN</a><button ref={menuButton} type="button" aria-expanded={menuOpen} aria-controls="account-sidebar" onClick={() => setMenuOpen((value) => !value)} style={{height:"100%",padding:0,border:0,background:"transparent",color:"inherit"}}><b>{menuOpen ? "Закрыть" : "Меню"}</b></button></div>
    {menuOpen && <button
      className="account-menu-backdrop"
      aria-label="Закрыть меню"
      onClick={() => { setMenuOpen(false); menuButton.current?.focus(); }}
    />}
    <aside id="account-sidebar" className={menuOpen ? "is-open" : ""}>
      <a className="account-logo room-design-wordmark" href={homeHref}>ROOM DESIGN</a>
      <p className="account-sidebar-tagline">БОЛЬШЕ, ЧЕМ ИНТЕРЬЕР</p>
      <nav aria-label="Разделы личного кабинета">{nav.map((item) => <a key={item.id} href={`#${item.id}`} aria-current={active === item.id ? "page" : undefined} onClick={(event) => { event.preventDefault(); choose(item.id); }}>{item.label}</a>)}</nav>
      <div className="account-sidebar-bottom"><p>ПРОСТРАНСТВО<br/>ДЛЯ ЛУЧШИХ ИДЕЙ</p><button type="button" onClick={() => void logout()}>Выйти</button></div>
    </aside>

    <div className="account-content">
      <header className="account-masthead">
        <div className="account-masthead-top"><a href={homeHref}>{configuratorHref ? "← В конфигуратор" : "← К проектам"}</a><span>СОЗДАЁМ ПРОСТРАНСТВА, В КОТОРЫХ ЖИВЁТ ЖИЗНЬ</span>{!norr && userForDropdown && <AccountDropdown user={userForDropdown} studio reservePlacement={false}/>}</div>
        <div className="account-masthead-grid"><div className="account-heading"><span className="account-kicker">{current.eyebrow}</span><h1>{title}</h1><p>{current.subtitle}</p></div><div className="account-masthead-art"><img src="/images/room-design/room-design-projects-dashboard-hero-reference.avif" alt=""/><p><i/>Good<br/>Rooms<br/>Better<br/>Lives<i/></p></div></div>
      </header>

      <AccountLedger plan={data.plan?.name || "Free"} balance={Number(data.account?.balance || 0)} operations={data.transactions?.length || 0}/>
      {error && <div className="account-message is-error" role="alert">{error}<button type="button" onClick={() => { setError(""); void load().catch(() => setError("Не удалось обновить данные.")); }}>Повторить</button></div>}
      {notice && <div className="account-message is-success" role="status">{notice}</div>}
      <div className="account-view" key={active}>
        {active === "profile" && <ProfileSection data={data}/>}
        {active === "plan" && <PlanSection data={data} onPurchase={() => choose("purchase")}/>}
        {active === "purchase" && <PurchaseSection packages={data.packages || []}/>}
        {active === "tokens" && <TokenHistory rows={data.transactions || []}/>}
        {active === "renders" && <RenderHistory rows={data.generations || []}/>}
        {active === "payments" && <PaymentHistory rows={data.payments || []}/>}
        {active === "settings" && <SettingsSection profile={data.profile} onSubmit={saveProfile}/>}
        {active === "security" && <SecuritySection identities={data.identities || []} onSubmit={changePassword}/>}
      </div>
      <footer className="account-footer"><span>ROOM DESIGN</span><p>{profileName || data.profile.email}</p></footer>
    </div>
  </main>;
}

function AccountLedger({plan,balance,operations}:{plan:string;balance:number;operations:number}) { return <section className="account-ledger" aria-label="Сводка аккаунта">{[["01","ТАРИФ",plan],["02","БАЛАНС",nf.format(balance)],["03","ОПЕРАЦИИ",nf.format(operations)]].map(([number,label,value])=><article key={number}><span className="account-number">{number}<i/></span><div><small>{label}</small><strong>{value}</strong>{label === "БАЛАНС" && <em>токенов</em>}</div></article>)}</section>; }
function AccountSection({number,title,aside,children}:{number:string;title:string;aside?:string;children:React.ReactNode}) { return <section className="account-section"><header><span className="account-number">{number}<i/></span><h2>{title}</h2>{aside && <small>{aside}</small>}</header><div className="account-section-body">{children}</div></section>; }
function Field({label,value}:{label:string;value?:React.ReactNode}) { return <div className="account-field"><small>{label}</small><p>{value || "—"}</p></div>; }
function Empty({children}:{children:string}) { return <div className="account-empty"><span>—</span><p>{children}</p></div>; }

function ProfileSection({data}:{data:Data}) { return <>
  <AccountSection number="04" title="Профиль" aside="ВАШИ ДАННЫЕ И НАСТРОЙКИ"><div className="account-fields"><Field label="Имя" value={data.profile.first_name}/><Field label="Фамилия" value={data.profile.last_name}/><Field label="Email" value={data.profile.email}/><Field label="Телефон" value={data.profile.phone}/><Field label="Компания / должность" value={data.profile.company_role}/><Field label="Дата регистрации" value={when(data.profile.created_at)}/></div><div className="account-profile-meta"><div><small>Способы входа</small><div className="account-tags">{data.identities?.map((item:any)=><span key={item.provider}>{item.provider === "google" ? "Google" : item.provider === "yandex" ? "Яндекс ID" : "Email + пароль"}</span>)}</div></div>{data.memberships?.length > 0 && <div><small>Организация</small>{data.memberships.map((item:any)=><p key={item.id}>{item.name} · {roleName(item.role)}</p>)}</div>}</div></AccountSection>
  <AccountSection number="05" title="Тариф и токены" aside="ИНФОРМАЦИЯ О ВАШЕМ ТАРИФЕ"><div className="account-plan-summary"><p><strong>{data.plan?.name || "Free"}</strong> · включено {nf.format(data.plan?.included_tokens || 0)} токенов</p><p>Расчётная стоимость новой AI-операции: <b>{nf.format(data.generationQuote?.tokenCost || 0)} токенов</b></p>{!data.generationQuote?.chargingEnabled && <p className="account-free-note">Стоимость AI-операции рассчитывается и сохраняется в истории. В текущем режиме токены не списываются.</p>}</div></AccountSection>
  </>; }

function PlanSection({data,onPurchase}:{data:Data;onPurchase:()=>void}) { return <AccountSection number="04" title="Тариф и токены" aside="ТЕКУЩИЕ УСЛОВИЯ"><div className="account-plan-hero"><div><small>Текущий тариф</small><strong>{data.plan?.name || "Free"}</strong><p>{data.plan?.description || "Базовый доступ к возможностям Room Design."}</p></div><dl><div><dt>Включено</dt><dd>{nf.format(data.plan?.included_tokens || 0)} токенов</dd></div><div><dt>Баланс</dt><dd>{nf.format(data.account?.balance || 0)} токенов</dd></div><div><dt>Расчёт операции</dt><dd>{nf.format(data.generationQuote?.tokenCost || 0)} токенов</dd></div></dl></div>{!data.generationQuote?.chargingEnabled && <div className="account-info-line">Стоимость AI-операции рассчитывается и сохраняется в истории. В текущем режиме токены не списываются.</div>}<button className="account-primary" type="button" onClick={onPurchase}>Посмотреть варианты пополнения</button></AccountSection>; }
function PurchaseSection({packages}:{packages:any[]}) { return <AccountSection number="04" title="Купить токены" aside="ПОПОЛНИТЕ БАЛАНС"><div className="account-disabled"><span>Пополнение временно недоступно</span><p>Мы откроем покупку токенов после подключения платёжного сервиса. Никакие тестовые платежи с этой страницы не создаются.</p></div>{packages.length > 0 && <div className="account-packages" aria-label="Будущие варианты пополнения">{packages.map((item)=><article key={item.id}><small>{item.name}</small><strong>{nf.format(item.token_amount)} токенов</strong><span>{(item.price/100).toLocaleString("ru-RU")} ₽</span></article>)}</div>}</AccountSection>; }
function TokenHistory({ rows, title = "История токенов", detailed = false }: {
  rows: any[]; title?: string; detailed?: boolean;
}) {
  return <AccountSection number="04" title={title} aside="ДВИЖЕНИЕ БАЛАНСА">
    {rows.length ? <div className="account-table-wrap">
      <table>
        <thead><tr>
          <th scope="col">{detailed ? "Дата и время" : "Операция"}</th>
          <th scope="col">{detailed ? "Операция" : "Дата"}</th>
          {detailed ? <>
            <th scope="col">Начислено</th>
            <th scope="col">Списано</th>
            <th scope="col">Остаток</th>
          </> : <><th scope="col">Статус</th><th scope="col">Токены</th></>}
        </tr></thead>
        <tbody>{rows.map(item => {
          const amount = Number(item.amount || 0);
          const description = String(item.description || "").trim();
          const welcomeCredit = item.type === "subscription_credit" && (
            String(item.idempotency_key || "").startsWith("regional-registration:") ||
            /^(стартовое начисление|стартовые токены)$/i.test(description)
          );
          const operation = welcomeCredit ? "Стартовое начисление" : operationName(item.type);
          const operationDetails = description && !welcomeCredit && description !== operation ? description : null;

          return <tr key={item.id}>
            {detailed ? <>
              <td data-label="Дата и время">{when(item.created_at, true)}</td>
              <th scope="row" className="rd-private-operation">
                {operation}{operationDetails && <small>{operationDetails}</small>}
              </th>
              <td data-label="Начислено">{amount > 0 ? `+${nf.format(amount)}` : "—"}</td>
              <td data-label="Списано">{amount < 0 ? nf.format(amount) : "—"}</td>
              <td data-label="Остаток">{nf.format(Number(item.balance_after ?? 0))}</td>
            </> : <>
              <td data-label="Операция">{operation}{operationDetails && <small>{operationDetails}</small>}</td>
              <td data-label="Дата">{when(item.created_at, true)}</td>
              <td data-label="Статус"><span className="account-status">{item.type === "generation" && amount === 0 ? "Расчёт" : "Проведено"}</span></td>
              <td data-label="Токены" className="is-number">{amount > 0 ? "+" : ""}{nf.format(amount)}</td>
            </>}
          </tr>;
        })}</tbody>
      </table>
    </div> : <Empty>История операций пока пуста.</Empty>}
  </AccountSection>;
}
function RenderHistory({rows}:{rows:any[]}) { return <AccountSection number="04" title="История рендеров" aside="СОХРАНЁННЫЕ ВИЗУАЛИЗАЦИИ">{rows.length ? <div className="account-render-grid">{rows.map((item)=><article key={item.id}>{item.image_deleted_at ? <div className="account-render-deleted">Изображение удалено по политике хранения</div> : <a href={`/api/account/generations/${item.id}`}><img src={`/api/account/generations/${item.id}`} alt={`Результат визуализации ${operationName(item.operation)}`}/><span>Открыть изображение</span></a>}<div><small>{operationName(item.operation)}</small><strong>{when(item.created_at,true)}</strong><p>{nf.format(Number(item.token_cost || 0))} токенов · расчёт</p></div></article>)}</div> : <Empty>Сохранённых рендеров пока нет.</Empty>}</AccountSection>; }
function PaymentHistory({rows}:{rows:any[]}) { const visible = rows.filter((item) => item.provider !== "mock"); return <AccountSection number="04" title="Платежи" aside="ИСТОРИЯ ОПЕРАЦИЙ">{visible.length ? <div className="account-table-wrap"><table><thead><tr><th>Дата</th><th>Сумма</th><th>Статус</th><th>Токены</th></tr></thead><tbody>{visible.map((item)=><tr key={item.id}><td data-label="Дата">{when(item.created_at,true)}</td><td data-label="Сумма">{(item.amount/100).toLocaleString("ru-RU")} {item.currency}</td><td data-label="Статус"><span className="account-status">{item.status === "paid" ? "Оплачен" : "Обрабатывается"}</span></td><td data-label="Токены" className="is-number">{nf.format(Number(item.token_amount || 0))}</td></tr>)}</tbody></table></div> : <Empty>Платежей пока нет.</Empty>}</AccountSection>; }
function SettingsSection({profile, onSubmit, privateAccount = false}: {
  profile: any; onSubmit: (event: FormEvent<HTMLFormElement>) => void; privateAccount?: boolean;
}) {
  return <AccountSection number="04" title={privateAccount ? "Настройки профиля" : "Настройки аккаунта"} aside="ЛИЧНЫЕ ДАННЫЕ">
    <form className="account-form" onSubmit={onSubmit}>
      <label>Имя<input name="firstName" defaultValue={profile.first_name || ""} autoComplete="given-name"/></label>
      <label>Фамилия<input name="lastName" defaultValue={profile.last_name || ""} autoComplete="family-name"/></label>
      {privateAccount && <label>Электронная почта<input type="email" value={profile.email || ""} readOnly/></label>}
      <label>Телефон<input name="phone" type="tel" defaultValue={profile.phone || ""} autoComplete="tel"/></label>
      <label>Компания / должность<input name="companyRole" defaultValue={profile.company_role || ""}/></label>
      {privateAccount && <label>Дата регистрации<input value={when(profile.created_at)} readOnly/></label>}
      <div className="account-form-actions"><button className="account-primary" type="submit">Сохранить изменения</button></div>
    </form>
  </AccountSection>;
}
function SecuritySection({identities,onSubmit,passwordCodeSent=false}:{identities:any[];onSubmit:(event:FormEvent<HTMLFormElement>)=>void;passwordCodeSent?:boolean}) { const hasPassword = identities.some((item) => item.provider === "password"); return <><AccountSection number="04" title="Способы входа" aside="ЗАЩИТА АККАУНТА"><div className="account-identities">{identities.map((item)=><article key={item.provider}><span>{item.provider === "google" ? "Google" : item.provider === "yandex" ? "Яндекс ID" : "Email + пароль"}</span><small>Подключено {when(item.created_at)}</small></article>)}</div></AccountSection>{hasPassword && <AccountSection number="05" title="Изменить пароль" aside="БЕЗОПАСНОСТЬ"><form className="account-form account-password-form" onSubmit={onSubmit}><label>Текущий пароль<input name="currentPassword" type="password" autoComplete="current-password" required/></label><label>Новый пароль<input name="newPassword" type="password" autoComplete="new-password" minLength={12} required/></label><label>Повторите новый пароль<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} required/></label>{passwordCodeSent && <label>Код из письма<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required/></label>}<div className="account-form-actions"><button className="account-primary" type="submit">{passwordCodeSent ? "Подтвердить смену пароля" : "Изменить пароль"}</button></div></form></AccountSection>}</>; }
function AccountLoading({ homeHref }: { homeHref: string }) { return <main className="account-loading" aria-busy="true"><aside><a className="room-design-wordmark" href={homeHref} aria-label="ROOM DESIGN">ROOM DESIGN</a></aside><div><i/><i/><i/><i/></div><span className="sr-only">Загружаем личный кабинет</span></main>; }
