"use client";

import { useRouter } from "next/navigation";
import type { publicProductVariants } from "@/lib/public-product-variants";

type Props = {
  variants: ReturnType<typeof publicProductVariants>;
  from: string;
  upholstered: boolean;
  lighting?: boolean;
};

function OptionRow({ label, value, choices, onSelect, wrapValue }: {
  label: string;
  value: string;
  choices: { href: string; label: string }[];
  onSelect: (href: string) => void;
  wrapValue?: boolean;
}) {
  return (
    <label className="public-product-option">
      <span>{label}</span>
      <span aria-hidden="true">—</span>
      {choices.length > 1 ? (
        <select value={value} onChange={event => onSelect(event.target.value)}>
          {choices.map(choice => <option key={choice.href} value={choice.href}>{choice.label}</option>)}
        </select>
      ) : <span className={wrapValue ? "public-product-option-value public-product-option-value--wrap" : "public-product-option-value"}>{choices[0]?.label}</span>}
    </label>
  );
}

export default function CatalogProductOptions({ variants, from, upholstered, lighting }: Props) {
  const router = useRouter();
  const { current, allFinishes, sizes, lights } = variants;
  const href = (target: string) => `${target}${target.includes("?") ? "&" : "?"}from=${encodeURIComponent(from)}`;
  const onSelect = (target: string) => router.replace(href(target), { scroll: false });

  return (
    <section className="public-product-options" aria-label="Комплектация">
      <OptionRow label={upholstered ? "Обивка" : "Отделка"} value={current.href} onSelect={onSelect}
        choices={allFinishes.map(option => ({
          href: option.href,
          label: [option.collection, option.finish].filter(Boolean).join(" · ") || "Уточняется",
        }))}/>
      <OptionRow label={lighting ? "Размер" : "Размеры (Ш × Г × В)"} value={current.href} onSelect={onSelect} wrapValue={lighting}
        choices={sizes.map(option => ({ href: option.href, label: option.dimensions || (lighting ? "Уточняется" : "Уточняются") }))}/>
      {lights.some(option => option.light) && <OptionRow label="Свет" value={current.href} onSelect={onSelect}
        choices={lights.map(option => ({ href: option.href, label: option.light || "Уточняется" }))}/>}
    </section>
  );
}
