"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const pathname = "/catalog/brands";

export default function BrandsDirectorySearch({ category, query }: { category?: string; query: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    function restoreSearch() {
      clearTimeout(timer.current);
      if (input.current) input.current.value = new URLSearchParams(location.search).get("q") ?? "";
    }
    window.addEventListener("popstate", restoreSearch);
    return () => {
      window.removeEventListener("popstate", restoreSearch);
      clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (input.current && input.current !== document.activeElement) input.current.value = query;
  }, [query]);

  function apply(form: HTMLFormElement) {
    clearTimeout(timer.current);
    const value = String(new FormData(form).get("q") ?? "").trim();
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (value) params.set("q", value);
    const href = params.size ? `${pathname}?${params}` : pathname;
    if (href !== location.pathname + location.search) router.replace(href, { scroll: false });
  }

  return (
    <form
      className="brands-directory-search"
      role="search"
      action={pathname}
      onSubmit={event => {
        event.preventDefault();
        apply(event.currentTarget);
      }}
    >
      {category && <input type="hidden" name="category" value={category} />}
      <button type="submit" aria-label="Найти бренд">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      </button>
      <input
        ref={input}
        type="search"
        name="q"
        placeholder="Найти бренд"
        aria-label="Поиск по названию бренда"
        maxLength={100}
        defaultValue={query}
        onChange={event => {
          const form = event.currentTarget.form;
          clearTimeout(timer.current);
          if (form) timer.current = setTimeout(() => apply(form), 220);
        }}
      />
    </form>
  );
}
