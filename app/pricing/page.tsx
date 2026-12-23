import { publicPageMetadata } from "@/lib/public-seo";
import type { Metadata } from "next";
import SiteNavigation from "@/app/site-navigation";
import PricingDocuments from "./pricing-documents";
import "./pricing.css";

export const metadata: Metadata = publicPageMetadata({
  path: "/pricing",
  title: "Услуги и тарификация | Room Design",
  description: "Сравните возможности Room Design для частных лиц и компаний, условия пробного периода и тарифы. Здесь же размещены оферта и политика конфиденциальности.",
});

const comparisonRows = [
  ["Стоимость в месяц после запуска платных тарифов", "0 ₽", "5 000 ₽"],
  ["Пробный бесплатный период", "30 дней", "30 дней"],
  ["Пользователи", "1", "Блоками по 5 мест"],
  ["Стартовые токены", "30", "—"],
  ["Токены для генераций в месяц", "0", "250"],
  ["Каталог и просмотр готовых 3D-моделей", true, true],
  ["Личные проекты", true, true],
  ["AI-инструменты", true, true],
  ["ИИ-ассистент", "Скоро", "Скоро"],
  ["Докупка токенов", true, true],
  ["Планировщик Room Design", true, true],
  ["Интерактивные конфигураторы фабрик", false, true],
  ["Цены и условия для фабрик", false, true],
  ["Собственные розничные цены", false, true],
  ["Собственная наценка", false, true],
  ["Управление командой", false, true],
  ["Передача заказчика", false, true],
  ["Верификация", "Не требуется", "Ручная"],
] as const;

export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const { document } = await searchParams;
  return (
    <>
      <SiteNavigation section="pricing" />
      <main className="rd-pricing-page">
        <section className="rd-pricing-intro" aria-labelledby="rd-pricing-title">
          <h1 id="rd-pricing-title">Услуги и тарификация</h1>
          <p>Условия после запуска тарификации. Пробный бесплатный тариф Free действует 30 дней с момента регистрации.</p>
          <table className="rd-pricing-table">
            <thead><tr><th scope="col">Услуга</th><th scope="col">Частное лицо</th><th scope="col">Компания</th></tr></thead>
            <tbody>
              {comparisonRows.map(([label, individual, company]) => (
                <tr key={label}>
                  <th scope="row" aria-describedby={label === "Передача заказчика" ? "rd-pricing-referral" : undefined}>
                    {label}{label === "Передача заказчика" && <sup>*</sup>}
                  </th>
                  {[individual, company].map((value, index) => (
                    <td key={index}>{typeof value === "boolean" ? (
                      <span className={value ? "rd-pricing-yes" : "rd-pricing-no"} role="img" aria-label={value ? "Да" : "Нет"}>{value ? "✓" : "×"}</span>
                    ) : value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p id="rd-pricing-referral" className="rd-pricing-note">* Если покупатель обращается в Room Design по товару, с его согласия мы передаём заявку и контактные данные верифицированному дилеру этой фабрики.</p>
        </section>
        <PricingDocuments selected={document} />
      </main>
    </>
  );
}
