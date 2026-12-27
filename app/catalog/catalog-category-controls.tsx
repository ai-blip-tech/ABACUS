import Link from "next/link";
import type { ComponentProps, ReactNode, Ref } from "react";
import "@/room-design-planner/furniture-in-my-room.css";
import "./brands/brands-directory.css";

export const catalogCategories = [
  { id: "furniture", label: "Мебель и свет" },
  { id: "porcelain", label: "Керамогранит" },
] as const;

export type CatalogCategory = (typeof catalogCategories)[number]["id"];

export function CatalogCategoryControls({ selected, label, furnitureHref, porcelainHref, centered, children }: {
  selected: CatalogCategory;
  label: string;
  furnitureHref: string;
  porcelainHref: string;
  centered?: boolean;
  children: ReactNode;
}) {
  return (
    <nav className={"brands-directory-categories" + (centered ? " brands-directory-categories--centered" : "")} aria-label={label}>
      {catalogCategories.map(({ id, label }) => (
        <Link key={id} href={id === "furniture" ? furnitureHref : porcelainHref} className="rd-in-my-room-trigger"
          prefetch={false} scroll={false} aria-current={selected === id ? "page" : undefined}>
          {label}
        </Link>
      ))}
      {children}
    </nav>
  );
}

export function BrandSearchField({ inputRef, ...props }: Pick<ComponentProps<"input">, "value" | "defaultValue" | "onChange"> & {
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <>
      <button type="submit" aria-label="Найти бренд">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      </button>
      <input {...props} ref={inputRef} type="search" name="q" placeholder="Найти бренд"
        aria-label="Поиск по названию бренда" maxLength={100} />
    </>
  );
}
