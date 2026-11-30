"use client";

import { useRouter } from "next/navigation";
import type { CatalogProductVariants } from "@/lib/public-product-variants";

type Props = {
  variants: CatalogProductVariants;
  from: string;
  upholstered: boolean;
  lighting?: boolean;
};

function OptionRow({ label, value, choices, onSelect, wrapValue }: {
  label: string;
  value: string;
  choices: { href: string; label: string; disabled?: boolean }[];
  onSelect: (href: string) => void;
  wrapValue?: boolean;
}) {
  return (
    <label className="public-product-option">
      <span>{label}</span>
      <span aria-hidden="true">—</span>
      {choices.length > 1 ? (
        <select value={value} onChange={event => onSelect(event.target.value)}>
          {choices.map(choice => <option key={choice.href} value={choice.href} disabled={choice.disabled}>{choice.label}</option>)}
        </select>
      ) : <span className={wrapValue ? "public-product-option-value public-product-option-value--wrap" : "public-product-option-value"}>{choices[0]?.label}</span>}
    </label>
  );
}

export default function CatalogProductOptions({ variants, from, upholstered, lighting }: Props) {
  const router = useRouter();
  const { current, allFinishes, sizes, lights, configurations } = variants;
  const href = (target: string) => `${target}${target.includes("?") ? "&" : "?"}from=${encodeURIComponent(from)}`;
  const onSelect = (target: string) => router.replace(href(target), { scroll: false });

  return (
    <section className="public-product-options" aria-label="Комплектация">
      {(!lighting || allFinishes.some(option => option.finish)) && <OptionRow label={upholstered ? "Обивка" : "Отделка"} value={current.href} onSelect={onSelect}
        choices={allFinishes.map(option => ({
          href: option.href,
          label: [option.collection, option.finish].filter(Boolean).join(" · ") || "Уточняется",
          disabled: "disabled" in option && option.disabled === true,
        }))}/>}
      {(!lighting || sizes.some(option => option.dimensions)) && <OptionRow label={lighting ? "Размер" : "Размеры (Ш × Г × В)"} value={current.href} onSelect={onSelect} wrapValue={lighting}
        choices={sizes.map(option => ({ href: option.href, label: option.dimensions || (lighting ? "Уточняется" : "Уточняются"),
          disabled: "disabled" in option && option.disabled === true }))}/>}
      {lights.some(option => option.light) && <OptionRow label="Свет" value={current.href} onSelect={onSelect}
        choices={lights.map(option => ({ href: option.href, label: option.light || "Уточняется",
          disabled: "disabled" in option && option.disabled === true }))}/>}
      {configurations && configurations.length > 1 && <details className="public-product-sku-options">
        <summary>Все комплектации</summary>
        <p>Здесь можно выбрать артикул, если нужное сочетание недоступно в переключателях выше.</p>
        <OptionRow label="Артикул и параметры" value={current.href} onSelect={onSelect}
          choices={configurations.map(({ href, article, finish, dimensions, light }) => ({
            href, label: [article, finish, dimensions, light].filter(Boolean).join(" · "),
          }))}/>
      </details>}
    </section>
  );
}
