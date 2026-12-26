"use client";

import { useEffect, useRef, useState } from "react";
import { FavoriteHeart } from "../catalog/product-favorite";
import { readFavoriteRenders, removeFavoriteRender, watchRenderFavorites } from "@/public/in-my-room/render-favorites.mjs";

type FavoriteRender = Awaited<ReturnType<typeof readFavoriteRenders>>[number];
const dateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });

export function useFavoriteRenders(enabled: boolean) {
  const [entries, setEntries] = useState<FavoriteRender[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let version = 0;
    async function refresh() {
      const current = ++version;
      try {
        const entries = await readFavoriteRenders();
        if (version === current) {
          setEntries(entries);
          setFailed(false);
        }
      } catch {
        if (version === current) setFailed(true);
      }
    }
    const stop = watchRenderFavorites(refresh);
    void refresh();
    return () => { version++; stop(); };
  }, [enabled]);

  return { entries, failed };
}

function renderDownloadName(entry: FavoriteRender) {
  const extension = /^data:image\/(jpeg|png|webp);/.exec(entry.source)?.[1] ?? "webp";
  return `room-design-${entry.id}.${extension}`;
}

export default function FavoriteRenders({ entries, failed, showHeading }: {
  entries?: FavoriteRender[];
  failed: boolean;
  showHeading: boolean;
}) {
  const [opened, setOpened] = useState<string>();
  const [removing, setRemoving] = useState<string>();
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = entries?.find(entry => entry.id === opened);

  useEffect(() => {
    const modal = dialog.current;
    if (selected && !modal?.open) modal?.showModal();
    if (!selected && modal?.open) modal.close();
  }, [selected]);

  async function remove(entry: FavoriteRender) {
    setRemoving(entry.id);
    setError("");
    try {
      await removeFavoriteRender(entry.id);
    } catch {
      setError("Не удалось удалить рендер из избранного. Попробуйте ещё раз.");
    } finally {
      setRemoving(undefined);
    }
  }

  return <section className="favorite-group" aria-label="Избранные рендеры">
    {showHeading && <h2>Рендеры<sup>{entries?.length ?? 0}</sup></h2>}
    {failed && <p className="favorite-empty" role="alert">Не удалось загрузить избранные рендеры.</p>}
    {!failed && !entries && <p className="favorite-empty" role="status">Загружаем рендеры…</p>}
    {!failed && entries?.length === 0 && <p className="favorite-empty">Здесь пока нет избранных рендеров.</p>}
    {error && <p className="favorite-empty" role="alert">{error}</p>}
    {!!entries?.length && <ul className="favorite-render-grid">
      {entries.map(entry => <li className="favorite-render-card" key={entry.id}>
        <button type="button" className="favorite-render-preview" aria-label={`Открыть рендер — ${entry.label}`}
          onClick={() => setOpened(entry.id)}>
          <img src={entry.source} alt={entry.label} loading="lazy" />
        </button>
        <button type="button" className="product-favorite" aria-pressed="true" aria-label={`Удалить рендер из избранного — ${entry.label}`}
          title="Удалить рендер из избранного" disabled={removing === entry.id} onClick={() => void remove(entry)}>
          <FavoriteHeart filled />
        </button>
        <div className="favorite-render-caption">
          <h3>{entry.label}</h3>
          <small>{entry.mode === "layout" ? "Planner" : "In My Room"} · {dateFormat.format(new Date(entry.created))}</small>
        </div>
      </li>)}
    </ul>}
    <dialog ref={dialog} className="favorite-dialog favorite-render-dialog" aria-labelledby="favorite-render-dialog-title"
      onClose={() => setOpened(undefined)}>
      <button className="favorite-dialog-close" type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}>×</button>
      {selected && <>
        <h2 id="favorite-render-dialog-title">{selected.label}</h2>
        <img src={selected.source} alt={selected.label} />
        <div className="favorite-dialog-actions">
          <a href={selected.source} download={renderDownloadName(selected)}>Скачать</a>
        </div>
      </>}
    </dialog>
  </section>;
}
