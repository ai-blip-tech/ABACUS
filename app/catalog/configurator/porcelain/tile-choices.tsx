import { useEffect, useState } from "react";
import { productFromTile, type CoverProduct } from "@/lib/floor-2/model";

export default function TileChoices({ samples = [], onChoose }: { samples?: CoverProduct[]; onChoose: (product: CoverProduct) => void }) {
  const [query, search] = useState("");
  const [items, set] = useState<CoverProduct[]>();
  const [error, fail] = useState(false);
  const term = query.trim();
  const choices = term ? items : samples;
  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const params = new URLSearchParams({
      type: "porcelain",
      page: "1",
      limit: "12",
      scope: "surfaces",
      covering: "1",
      searchBy: "product",
      q: term,
    });
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch("/api/catalog?" + params, { signal: controller.signal });
          if (!response.ok) throw Error();
          const { products } = await response.json();
          const tiles: CoverProduct[] = [];
          for (const item of products) {
            try {
              const p = productFromTile(item);
              if (p.image) tiles.push(p);
            } catch {
              continue;
            }
          }
          if (!controller.signal.aborted) set(tiles);
        } catch {
          if (!controller.signal.aborted) fail(true);
        }
      },
      250,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [term]);
  return (
    <>
      <input
        type="search"
        aria-label="Поиск керамогранита"
        placeholder="Название или артикул"
        value={query}
        onChange={(e) => {
          if (e.target.value.trim() !== term) { set(undefined); fail(false); }
          search(e.target.value);
        }}
      />
      {term && error ? (
        <p role="alert">Не удалось загрузить образцы</p>
      ) : !choices ? (
        <p>Загружаем образцы…</p>
      ) : !choices.length ? (
        term ? <p>Образцы не найдены</p> : null
      ) : (
        <TileSampleGrid items={choices} onChoose={onChoose} />
      )}
    </>
  );
}

function TileSampleGrid({items, onChoose}: {items: CoverProduct[]; onChoose: (p: CoverProduct) => void}) {
  return (
    <div className="pc-tile-choices">
      {items.map((p) => (
        <button key={JSON.stringify([p.partner, p.variantId, p.widthMm, p.heightMm])} type="button" onClick={() => onChoose(p)} title={p.brand + " · " + p.name}>
          <img src={p.image} alt="" loading="lazy" />
          <small>{p.brand}</small>
          <b>{p.name}</b>
          <small>
            {p.widthMm} × {p.heightMm} мм
          </small>
        </button>
      ))}
    </div>
  );
}
