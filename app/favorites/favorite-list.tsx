"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import ProductFavorite, {
  FavoriteHeart, removeCatalogFavorite, restoreCatalogFavorite, useCatalogFavorites,
  type CatalogFavoriteEntry,
} from "../catalog/product-favorite";
import { cabinetEuroCents, cabinetRubles, useCabinetEuroRate } from "@/room-design-planner/cabinet-currency";
import { removeCabinetSpecification, saveCabinetSpecification } from "@/lib/specification-store";
import { isCaliaSpecification } from "@/lib/specification-item";
import { photoBlob, readConfigurations, type Configuration } from "./configurations";
import FavoriteRenders, { useFavoriteRenders } from "./favorite-renders";
import { catalogProductReturnUrl, loadCatalogReference } from "@/public/in-my-room/catalog.mjs";
import { readLayoutPicker, returnLayoutProduct } from "@/public/in-my-room/layout-picker.mjs";

type Filter = "all" | "configurator" | "catalog" | "renders";
type CatalogDetail = { article?: string; dimensions?: string; price?: number; unit?: string; image?: string };
type Saved = { source: "catalog"; item: CatalogFavoriteEntry } | { source: "configurator"; item: Configuration };
type Row = Saved & {
  key: string; brand: string; article: string; dimensions: string; price: string; rubles?: number; unit?: string; image?: string;
};
const groups = [
  { id: "configurator", label: "Из конфигуратора" },
  { id: "catalog", label: "Из каталога" },
] as const;
const filters = [{ id: "all", label: "Все" }, ...groups, { id: "renders", label: "Рендеры" }] as const;
const ruble = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
const plural = new Intl.PluralRules("ru-RU");
const positionLabel = { one: "позиция", few: "позиции", many: "позиций", other: "позиции", zero: "позиций", two: "позиции" };

function rowSummary(rows: Row[]) {
  const priced = rows.filter(row => row.rubles !== undefined && !row.unit);
  return {
    count: priced.length,
    text: `${rows.length} ${positionLabel[plural.select(rows.length)]}`,
    total: priced.length ? `${ruble.format(priced.reduce((sum, row) => sum + (row.rubles ?? 0), 0))} ₽` : "—",
  };
}

function FavoritePhoto({ row }: { row: Row }) {
  const photo = row.source === "configurator" ? row.item.photos?.front : undefined;
  const attachPhoto = useCallback((image: HTMLImageElement | null) => {
    if (!image || !photo) return;
    const url = URL.createObjectURL(photoBlob(photo));
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const image = row.source === "catalog" ? row.image : undefined;
  return <span className="favorite-photo">
    {(image || photo) && <img ref={attachPhoto} src={image} alt="" loading="lazy" />}
  </span>;
}

function Price({ row }: { row: Row }) {
  return <span className={`favorite-price${row.rubles === undefined ? " favorite-price-muted" : ""}`}>
    {row.price}{row.unit && row.rubles !== undefined && <small> / {row.unit}</small>}
  </span>;
}

function DocumentIcon() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8" />
  </svg>;
}

export default function FavoriteList({ pickerId, embedded = false }: { pickerId?: string; embedded?: boolean }) {
  const products = useCatalogFavorites();
  const renders = useFavoriteRenders(!pickerId);
  const renderCount = renders.entries?.length ?? 0;
  const [configurations, setConfigurations] = useState<Configuration[]>();
  const [details, setDetails] = useState<Record<string, CatalogDetail | null>>({});
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [removedItems, setRemovedItems] = useState<Saved[]>([]);
  const removed = removedItems.at(-1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState<string>();
  const [picker, setPicker] = useState<ReturnType<typeof readLayoutPicker>>();
  const [picking, setPicking] = useState<string>();
  const pickingRef = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const mainTitle = useRef<HTMLHeadingElement>(null);
  const rate = useCabinetEuroRate(Boolean(configurations?.some(item => !/^\d+₽$/u.test(item.price.replace(/\s/gu, "")) && cabinetEuroCents(item.price, item.priceInCents) !== undefined)));

  useEffect(() => {
    if (pickerId) setPicker(readLayoutPicker(pickerId));
  }, [pickerId]);

  useEffect(() => {
    let current = 0;
    const refresh = async () => {
      const id = ++current;
      try {
        const items = await readConfigurations();
        if (current === id) { setConfigurations(items); setFailed(false); }
      } catch { if (current === id) setFailed(true); }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("roomdesign:configurator-favorites", refresh);
    return () => {
      current++;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("roomdesign:configurator-favorites", refresh);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function loadDetails() {
      for (let start = 0; start < products.length && !signal.aborted; start += 4) {
        const batch = await Promise.all(products.slice(start, start + 4).map(async ({ href }) => {
          try {
            const response = await fetch(`/favorites/specification/item?href=${encodeURIComponent(href)}`, { signal });
            return [href, response.ok ? await response.json() as CatalogDetail : null] as const;
          } catch { return [href, null] as const; }
        }));
        if (!signal.aborted) setDetails(previous => ({ ...previous, ...Object.fromEntries(batch) }));
      }
    }
    void loadDetails();
    return () => controller.abort();
  }, [products]);

  useEffect(() => {
    if (opened && !dialog.current?.open) dialog.current?.showModal();
  }, [opened]);

  const configurationRows: Row[] = (configurations ?? []).map(item => {
    const { width, depth, height } = item.size;
    const savedRubles = /^\d+₽$/u.test(item.price.replace(/\s/gu, ""));
    const converted = !savedRubles && !isCaliaSpecification(item)
      ? cabinetRubles(cabinetEuroCents(item.price, item.priceInCents), rate)
      : undefined;
    const price = converted || item.price || "По запросу";
    const amount = /^(\d+)₽$/u.exec(price.replace(/\s/gu, ""));
    return {
      source: "configurator", item, key: JSON.stringify([item.scope, item.fingerprint]),
      brand: item.factoryName || (isCaliaSpecification(item) ? "Calia Italia" :
        item.factory === "giovannetti" ? "Giovannetti" : item.factory === "saloni" || item.scope === "saloni-furniture" ? "Saloni" : "NORR Møbler"),
      article: item.table?.factoryCode || item.table?.article || item.table?.support?.article ||
        item.modules.map(module => module.article).filter(Boolean).join(" + "),
      dimensions: width && depth && height ? `${width} × ${depth} × ${height}` : "",
      price, rubles: amount && Number.isSafeInteger(Number(amount[1])) ? Number(amount[1]) : undefined,
    };
  });
  const catalogRows: Row[] = products.map(item => {
    const detail = details[item.href];
    const amount = detail?.price;
    const rubles = typeof amount === "number" && Number.isFinite(amount) && amount > 0 ? Math.round(amount) : undefined;
    return {
      source: "catalog", item, key: item.href, brand: item.brand || "", article: detail?.article || item.article || "",
      dimensions: detail?.dimensions?.replace(/\s*мм$/u, "") || "", unit: detail?.unit, rubles,
      price: rubles !== undefined ? `${ruble.format(rubles)} ₽` : detail === undefined ? "Уточняем…" : "По запросу",
      image: detail?.image || item.image,
    };
  });
  const all = [...configurationRows, ...catalogRows];
  const visible = filter === "all" ? all : filter === "configurator" ? configurationRows : filter === "catalog" ? catalogRows : [];
  const counts: Record<Filter, number> = { all: all.length + renderCount, configurator: configurationRows.length, catalog: catalogRows.length, renders: renderCount };
  const showRenders = !pickerId && (filter === "renders" || filter === "all" && renderCount > 0);
  const summary = rowSummary(visible);
  const selected = all.find(row => row.key === opened);
  const proposalHref = "/favorites/specification" + (filter === "all" ? "" : `?source=${filter}`);

  async function pickFavorite(row: Row) {
    if (!pickerId || !picker || pickingRef.current) return;
    pickingRef.current = true;
    setPicking(row.key);
    setError("");
    try {
      let selection;
      if (row.source === "catalog") {
        const url = catalogProductReturnUrl(row.item.href);
        const [, , , source, product] = url.pathname.split("/");
        url.searchParams.set("source", source);
        url.searchParams.set("product", product);
        if (row.article && row.article.length <= 100) url.searchParams.set("article", row.article);
        selection = await loadCatalogReference(url.searchParams);
      } else {
        const { name, size, photos, modules, table } = row.item;
        const view = photoBlob(photos.view);
        const image = view.size ? view : photoBlob(photos.front);
        if (!image.size) throw new Error("Missing configuration photo");
        const finishes = table?.finishes || modules.flatMap(module => module.finishes ?? []);
        const description = [row.brand, ...new Set(finishes.map(({ material, article }) => [material, article].filter(Boolean).join(" ")))].filter(Boolean).join(" · ");
        selection = { product: { name, size, image, description }, productKey: row.key };
      }
      if (await returnLayoutProduct(pickerId, selection, "favorites")) return;
      setError("Откройте «Избранное» заново из In My Room.");
    } catch {
      setError("Не удалось загрузить товар. Попробуйте ещё раз.");
    }
    pickingRef.current = false;
    setPicking(undefined);
  }

  function recordRemoval(saved: Saved) {
    setError("");
    setRemovedItems(previous => [...previous, saved]);
    mainTitle.current?.focus({ preventScroll: true });
  }

  async function changeFavorite(saved: Saved, restore: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (saved.source === "catalog") {
        if (restore) restoreCatalogFavorite(saved.item);
        else removeCatalogFavorite(saved.item.href);
      } else {
        const config = saved.item;
        if (restore) {
          await saveCabinetSpecification({ ...config, photos: { front: photoBlob(config.photos.front), view: photoBlob(config.photos.view) } });
        } else await removeCabinetSpecification(config.scope, config.fingerprint);
        window.dispatchEvent(new Event("roomdesign:configurator-favorites"));
      }
      if (restore) {
        setRemovedItems(previous => previous.filter(item => item !== saved));
        mainTitle.current?.focus({ preventScroll: true });
      } else {
        dialog.current?.close();
        recordRemoval(saved);
      }
    } catch {
      setError(restore ? "Не удалось вернуть товар. Попробуйте ещё раз." : "Не удалось удалить товар. Попробуйте ещё раз.");
    } finally { setBusy(false); }
  }

  const Title = embedded ? "h2" : "h1";
  return <>
    {picker && <a className="favorite-picker-back" href={picker.returnTo}>{picker.mode === "layout" ? "← К планировке" : "← В In My Room"}</a>}
    <Title tabIndex={-1} ref={mainTitle}>Избранное{!embedded && counts.all > 0 && <sup>{counts.all}</sup>}</Title>
    {pickerId && <p className="favorite-picker-hint">{picker
      ? "Дважды нажмите на товар или нажмите «Выбрать», чтобы добавить его."
      : picker === null ? "Откройте «Избранное» из In My Room, чтобы выбрать товар." : "Открываем избранное…"}</p>}
    <div className="favorite-toolbar">
      <div className="favorite-filters" role="group" aria-label="Разделы избранного">
        {filters.filter(({ id }) => !pickerId || id !== "renders").map(({ id, label }) => <button key={id} type="button"
          aria-pressed={filter === id} onClick={() => setFilter(id)}>
          {label} <span>{counts[id]}</span>
        </button>)}
      </div>
      {!pickerId && filter !== "renders" && <div className="favorite-toolbar-total">
        <div className="favorite-total" aria-live="polite">
          <small>{summary.text}{summary.count < visible.length && ` · с ценой ${summary.count}`}</small>
          {summary.total}
        </div>
        {visible.length > 0 ? <a className="favorite-specification rd-gradient-button" href={proposalHref} target="_blank" rel="noopener noreferrer">
          <DocumentIcon /> Спецификация
        </a> : <button className="favorite-specification rd-gradient-button" type="button" disabled>
          <DocumentIcon /> Спецификация
        </button>}
      </div>}
    </div>
    <div className="favorite-notice" role="status">
      {removed && <>«{removed.item.name}» удалено из избранного <button type="button" disabled={busy} onClick={() => void changeFavorite(removed, true)}>Вернуть</button></>}
    </div>
    {error && !opened && <p className="favorite-empty" role="alert">{error}</p>}
    {groups.map(({ id, label }) => {
      const rows = id === "configurator" ? configurationRows : catalogRows;
      if ((filter !== "all" && filter !== id) || !rows.length) return null;
      return <section className="favorite-group" key={id} aria-labelledby={`favorite-${id}`}>
        <h2 id={`favorite-${id}`}>{label}<sup>{rows.length}</sup></h2>
        <div className="favorite-row favorite-row-header" aria-hidden="true">
          <span>Товар / фабрика</span><span>Артикул</span><span>Размеры, мм</span><span>Стоимость</span>
        </div>
        <ul>{rows.map(row => <li className="favorite-row" key={row.key}
          onDoubleClick={picker ? () => void pickFavorite(row) : undefined}>
          <FavoritePhoto row={row} />
          <div className="favorite-row-name">
            <h3>{pickerId ? row.item.name : <button className="favorite-row-open" onClick={() => setOpened(row.key)} type="button">{row.item.name}</button>}</h3>
            <small>{row.brand}</small>
          </div>
          <span className="favorite-article">{row.article || "—"}</span>
          <span className="favorite-dimensions">{row.dimensions || "—"}</span>
          <Price row={row} />
          {pickerId ? <button className="favorite-pick" type="button" disabled={!picker || !!picking}
            aria-label={`Выбрать — ${row.item.name}`} onClick={() => void pickFavorite(row)}>
            {picking === row.key ? "…" : "Выбрать"}
          </button> : row.source === "catalog" ? <ProductFavorite product={row.item} onRemove={() => recordRemoval(row)} /> :
            <button className="product-favorite" type="button" title="Удалить из избранного"
              aria-label={`Удалить из избранного — ${row.item.name}`} disabled={busy} onClick={() => void changeFavorite(row, false)}>
              <FavoriteHeart filled />
            </button>}
        </li>)}</ul>
      </section>;
    })}
    {showRenders && <FavoriteRenders {...renders} showHeading={filter === "all"} />}
    {(filter === "all" || filter === "configurator") && failed && <p className="favorite-empty" role="alert">Не удалось загрузить избранное конфигуратора.</p>}
    {(filter === "all" || filter === "configurator") && !failed && !configurations && <p className="favorite-empty" role="status">Загружаем избранное…</p>}
    {filter !== "renders" && !showRenders && !visible.length && (filter === "catalog" || configurations) && <div className="favorite-empty">
      <p>Здесь пока нет избранных товаров.</p>
      {filter !== "configurator" && <Link href={picker ? `/catalog?layoutPicker=${pickerId}` : "/catalog"}>Перейти в каталог</Link>}
    </div>}
    <dialog className="favorite-dialog" ref={dialog} aria-labelledby="favorite-dialog-title" onClose={() => { setOpened(undefined); setError(""); }}>
      <button className="favorite-dialog-close" type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}>×</button>
      {selected && <>
        <small>{selected.brand}</small><h2 id="favorite-dialog-title">{selected.item.name}</h2>
        <FavoritePhoto row={selected} />
        <div className="favorite-dialog-line"><span>Артикул</span><b>{selected.article || "—"}</b></div>
        <div className="favorite-dialog-line"><span>Размеры, мм</span><b>{selected.dimensions || "—"}</b></div>
        <div className="favorite-dialog-line"><span>Стоимость</span><Price row={selected} /></div>
        {error && <p role="alert">{error}</p>}
        <div className="favorite-dialog-actions">
          {selected.source === "catalog" && <Link href={selected.item.href} prefetch={false}>Открыть карточку товара</Link>}
          <button className="favorite-remove" type="button" disabled={busy} onClick={() => void changeFavorite(selected, false)}>Убрать из избранного</button>
        </div>
      </>}
    </dialog>
  </>;
}
