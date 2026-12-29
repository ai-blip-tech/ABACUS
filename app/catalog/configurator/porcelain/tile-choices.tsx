import { useEffect, useState } from "react";
import { productFromTile, type CoverProduct } from "@/lib/floor-2/model";

export default function TileChoices({ onChoose }: { onChoose: (product: CoverProduct) => void }) {
  const [query, search] = useState("");
  const [items, set] = useState<CoverProduct[]>();
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      type: "porcelain",
      page: "1",
      limit: "12",
      scope: "surfaces",
      covering: "1",
      q: query.trim(),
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
      query ? 250 : 0,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);
  return (
    <>
      <input
        type="search"
        aria-label="Поиск керамогранита"
        placeholder="Бренд, название или артикул"
        value={query}
        onChange={(e) => {
          set(undefined);
          fail(false);
          search(e.target.value);
        }}
      />
      {error ? (
        <p role="alert">Не удалось загрузить образцы</p>
      ) : !items ? (
        <p>Загружаем образцы…</p>
      ) : !items.length ? (
        <p>Образцы не найдены</p>
      ) : (
        <div className="pc-tile-choices">
          {items.map((p) => (
            <button key={p.variantId} onClick={() => onChoose(p)} title={p.brand + " · " + p.name}>
              <img src={p.image} alt="" loading="lazy" />
              <small>{p.brand}</small>
              <b>{p.name}</b>
              <small>
                {p.widthMm} × {p.heightMm} мм
              </small>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
