"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CatalogProductVariants } from "@/lib/public-product-variants";
import type { LaudarteFinishGroup } from "@/lib/laudarte-catalog";

type Props = {
  variants: CatalogProductVariants;
  from: string;
  upholstered: boolean;
  lighting?: boolean;
  lightingSize?: string;
  namedConfigurations?: boolean;
  dimensionLabel?: string;
  finishLabel?: string;
  hideFinish?: boolean;
  fabric?: { selected?: string; options: string[] };
  configurationOnly?: boolean;
  splitArticles?: boolean;
  finishGroups?: LaudarteFinishGroup[];
  finishes?: string;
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

function FinishSwatch({ image, label }: { image: string; label: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="public-product-finish-swatch"
      onPointerEnter={event => {
        if (event.pointerType === "mouse") setExpanded(true);
      }}
      onPointerLeave={event => {
        if (event.pointerType === "mouse") setExpanded(false);
      }}>
      <button type="button" aria-label={`Увеличить образец: ${label}`} aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}
        onBlur={() => setExpanded(false)}
        onKeyDown={event => {
          if (event.key === "Escape") setExpanded(false);
        }}>
        <img src={image} alt="" width={28} height={28} />
      </button>
      {expanded && <span className="public-product-finish-preview" aria-hidden="true">
        <img src={image} alt="" width={160} height={160} />
      </span>}
    </div>
  );
}

export default function CatalogProductOptions({ variants, from, upholstered, lighting, lightingSize, namedConfigurations, dimensionLabel, finishLabel, hideFinish, fabric, configurationOnly, splitArticles, finishGroups, finishes = "" }: Props) {
  const router = useRouter();
  const { current, allFinishes, sizes, lights, configurations } = variants;
  const navigate = (target: string, selected: string, selectedFabric?: string) => {
    const [pathname, query] = target.split("?");
    const params = new URLSearchParams(query);
    if (selected) params.set("finishes", selected);
    if (selectedFabric) params.set("fabric", selectedFabric);
    params.set("from", from);
    router.replace(`${pathname}?${params}`, { scroll: false });
  };
  const onSelect = (target: string) => navigate(
    target, finishes, sizes.some(option => option.href === target && !("disabled" in option && option.disabled)) ? fabric?.selected : undefined,
  );
  const selected = new URLSearchParams(finishes);

  const selectedSize = lightingSize && <OptionRow label="Размеры" value={current.href} onSelect={onSelect}
    choices={[{ href: current.href, label: lightingSize }]} wrapValue/>;

  if (splitArticles && configurations?.length) {
    const sizes = new Map<string, string>();
    for (const option of configurations) {
      if (!sizes.has(option.finish) || option.href === current.href) sizes.set(option.finish, option.href);
    }
    const articles = configurations.filter(option => option.finish === current.finish);
    return <section className="public-product-options" aria-label="Комплектация">
      <OptionRow label="Комплектация" value={current.href} onSelect={onSelect}
        choices={Array.from(sizes, ([label, href]) => ({ label, href }))}/>
      {articles.length > 1 && <OptionRow label="Артикул" value={current.href} onSelect={onSelect}
        choices={articles.map(option => ({ href: option.href, label: option.article }))}/>}
      {selectedSize}
    </section>;
  }

  if (configurationOnly && configurations?.length) {
    return <section className="public-product-options" aria-label="Комплектация">
      <OptionRow label={finishLabel ?? "Схема"} value={current.href} onSelect={onSelect}
        choices={configurations.map(option => ({ href: option.href, label: option.finish }))}/>
      {selectedSize}
      {(!lighting || current.dimensions) && <OptionRow label={dimensionLabel ?? "Размеры (Ш × Г × В)"} value={current.href} onSelect={onSelect}
        choices={[{ href: current.href, label: current.dimensions }]} wrapValue/>}
    </section>;
  }

  return (
    <section className="public-product-options" aria-label="Комплектация">
      {!hideFinish && (!lighting || allFinishes.some(option => option.finish)) && <OptionRow label={finishLabel ?? (namedConfigurations ? "Исполнение" : upholstered ? "Обивка" : "Отделка")} value={current.href} onSelect={onSelect}
        choices={allFinishes.map(option => ({
          href: option.href,
          label: [option.collection, option.finish].filter(Boolean).join(" · ") || "Уточняется",
          disabled: "disabled" in option && option.disabled === true,
        }))}/>}
      {!!fabric?.options.length && <OptionRow label="Ткань" value={fabric.selected ?? ""}
        onSelect={value => navigate(current.href, finishes, value)}
        choices={[{ href: "", label: "Выбрать ткань" }, ...fabric.options.map(option => ({ href: option, label: option }))]}/>}
      {selectedSize}
      {(!lighting || sizes.some(option => option.dimensions)) && <OptionRow label={dimensionLabel ?? (lighting ? "Размер" : "Размеры (Ш × Г × В)")} value={current.href} onSelect={onSelect} wrapValue={lighting}
        choices={sizes.map(option => ({ href: option.href, label: option.dimensions || (lighting ? "Уточняется" : "Уточняются"),
          disabled: "disabled" in option && option.disabled === true }))}/>}
      {lights.some(option => option.light) && <OptionRow label="Свет" value={current.href} onSelect={onSelect}
        choices={lights.map(option => ({ href: option.href, label: option.light || "Уточняется",
          disabled: "disabled" in option && option.disabled === true }))}/>}
      {!!finishGroups?.length && <details className="public-product-sku-options">
        <summary>Фабричные отделки{selected.size > 0 ? ` · выбрано ${selected.size}` : ""}</summary>
        {finishGroups.map(group => {
          const choice = group.options.find(option => option.id === selected.get(group.id));
          return <div className="public-product-finish-group" key={group.id}>
            <OptionRow label={group.label} value={choice?.id ?? ""} onSelect={value => {
              const next = new URLSearchParams(selected);
              if (value) next.set(group.id, value);
              else next.delete(group.id);
              navigate(current.href, next.toString());
            }} choices={[{ href: "", label: "Выбрать" }, ...group.options.map(option => ({ href: option.id, label: option.label }))]}/>
            {choice?.image && <FinishSwatch key={choice.id} image={choice.image} label={choice.label} />}
          </div>;
        })}
      </details>}
      {configurations && configurations.length > 1 && <details className="public-product-sku-options">
        <summary>Все комплектации</summary>
        <p>{namedConfigurations ? "Выберите готовое сочетание параметров." : "Здесь можно выбрать артикул, если нужное сочетание недоступно в переключателях выше."}</p>
        <OptionRow label={namedConfigurations ? "Вариант" : "Артикул и параметры"} value={current.href} onSelect={onSelect}
          choices={configurations.map(({ href, article, finish, dimensions, light }) => ({
            href, label: [article, finish, dimensions, light].filter(Boolean).join(" · "),
          }))}/>
      </details>}
    </section>
  );
}
