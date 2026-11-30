"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type Props = {
  base: string;
  types: { type: string; name: string }[];
  sortOptions: { value: string; label: string }[];
  query: string;
  type: string;
  sort: string;
  stock: boolean;
  collection: string;
};

export default function BrandFilters({ base, types, sortOptions, query, type, sort, stock, collection }: Props) {
  const router = useRouter();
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
      <label>
        <span>Тип товара</span>
        <span className="brand-filter-icon">
          <select name="type" key={type} defaultValue={type} onChange={event => apply(event.currentTarget.form!)}>
            <option value="">Все категории</option>
            {types.map(option => <option key={option.type} value={option.type}>{option.name}</option>)}
          </select>
          <Chevron />
        </span>
      </label>
      <label>
        <span>Сортировка</span>
        <span className="brand-filter-icon">
          <select name="sort" key={sort} defaultValue={sort} onChange={event => apply(event.currentTarget.form!)}>
            {sortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <Chevron />
        </span>
      </label>
      <label className="brand-stock-filter">
        <input type="checkbox" name="stock" value="1" key={String(stock)} defaultChecked={stock} onChange={event => apply(event.currentTarget.form!)}/>
        <span>Только в наличии</span>
      </label>
      <Link className="brand-reset" href={base} scroll={false} onClick={() => {
        clearTimeout(timer.current);
        if (searchRef.current) searchRef.current.value = "";
      }}>Сбросить фильтры</Link>
      <button className="brand-filter-submit" type="submit">Применить фильтры</button>
    </form>
  );
}

function Chevron() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>;
}
