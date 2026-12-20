"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import CatalogOptionMenu from "@/app/catalog-sort-menu";

const subscribeToHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

type Props = {
  unpriced?: boolean;
  base: string;
  types: { type: string; name: string }[];
  sortOptions: { value: string; label: string }[];
  query: string;
  type: string;
  sort: string;
  stock: boolean;
  collection: string;
};

export default function BrandFilters({ unpriced, base, types, sortOptions, query, type, sort, stock, collection }: Props) {
  const router = useRouter();
  const enhanced = useSyncExternalStore(subscribeToHydration, clientHydrated, serverHydrated);
  const formRef = useRef<HTMLFormElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    function restoreSearch() {
      clearTimeout(timer.current);
      if (searchRef.current) searchRef.current.value = new URLSearchParams(location.search).get("q") || "";
    }
    window.addEventListener("popstate", restoreSearch);
    return () => {
      window.removeEventListener("popstate", restoreSearch);
      clearTimeout(timer.current);
    };
  }, []);

  function apply(form: HTMLFormElement, replace = false) {
    clearTimeout(timer.current);
    const data = new FormData(form);
    const params = new URLSearchParams();
    for (const field of ["q", "type", "sort", "stock", "collection"]) {
      const value = String(data.get(field) ?? "").trim();
      if (value) params.set(field, value);
    }
    const href = params.size ? `${base}?${params}` : base;
    if (href === location.pathname + location.search) return;
    if (replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  }

  return (
    <form
      className="brand-filters"
      ref={formRef}
      data-enhanced={enhanced || undefined}
      action={base}
      onSubmit={event => {
        event.preventDefault();
        apply(event.currentTarget);
      }}
    >
      {collection && <input type="hidden" name="collection" value={collection} />}
      <label className="brand-filter-search">
        <span>Поиск по каталогу фабрики</span>
        <span className="brand-filter-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
          <input
            type="search"
            name="q"
            placeholder="Название или артикул"
            maxLength={100}
            defaultValue={query}
            ref={searchRef}
            onChange={() => {
              clearTimeout(timer.current);
              timer.current = setTimeout(() => {
                if (formRef.current) apply(formRef.current, true);
              }, 280);
            }}
          />
        </span>
      </label>
      <BrandFilterMenu name="type" label={base === "/catalog/brands/vibia" ? "Коллекция" : "Тип товара"} value={type} enhanced={enhanced} onApply={apply}
        options={[{ value: "", label: "Все категории" }, ...types.map(({ type, name }) => ({ value: type, label: name }))]} />
      <BrandFilterMenu name="sort" label="Сортировка" value={sort} enhanced={enhanced} onApply={apply} options={sortOptions} />
      {!unpriced && <label className="brand-stock-filter">
        <input type="checkbox" name="stock" value="1" key={String(stock)} defaultChecked={stock} onChange={event => apply(event.currentTarget.form!)}/>
        <span>Только в наличии</span>
      </label>}
      <Link className="brand-reset" href={base} scroll={false} onClick={() => {
        clearTimeout(timer.current);
        if (searchRef.current) searchRef.current.value = "";
      }}>Сбросить фильтры</Link>
      <button className="brand-filter-submit" type="submit">Применить фильтры</button>
    </form>
  );
}

function BrandFilterMenu({ name, label, value, options, enhanced, onApply }: {
  name: "type" | "sort";
  label: string;
  value: string;
  options: Props["sortOptions"];
  enhanced: boolean;
  onApply: (form: HTMLFormElement) => void;
}) {
  const id = useId();
  const select = useRef<HTMLSelectElement>(null);
  const [selection, setSelection] = useState({ fromRoute: value, current: value });
  if (selection.fromRoute !== value) setSelection({ fromRoute: value, current: value });

  return (
    <div className="brand-filter-menu" data-filter={name}>
      {enhanced ? <span className="brand-filter-menu-label">{label}</span> : <label className="brand-filter-menu-label" htmlFor={id}>{label}</label>}
      <select name={name} id={id} key={value} defaultValue={value} ref={select} hidden={enhanced} onChange={event => {
        setSelection({ fromRoute: value, current: event.currentTarget.value });
        if (event.currentTarget.form) onApply(event.currentTarget.form);
      }}>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {enhanced && (
        <CatalogOptionMenu label={label} value={selection.current} options={options} onChange={next => {
          const field = select.current;
          if (!field?.form) return;
          field.value = next;
          setSelection({ fromRoute: value, current: next });
          onApply(field.form);
        }} />
      )}
    </div>
  );
}
