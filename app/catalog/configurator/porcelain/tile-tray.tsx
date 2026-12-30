import { useRef } from "react";
import ProductFavorite from "@/app/catalog/product-favorite";
import { regionProduct, type CoverProduct } from "@/lib/floor-2/model";
import type { PlannerWallFinish } from "@/lib/planning-plan/wall-finishes";
import type { Room } from "./surfaces";

export const tileKey = (p: CoverProduct) => JSON.stringify([p.partner, p.variantId, p.widthMm, p.heightMm]);

export function wallSamples(finishes?: Record<string, PlannerWallFinish>) {
  const result: CoverProduct[] = [];
  for (const finish of Object.values(finishes ?? {})) {
    const assigned = new Set([
      ...Object.values(finish.roomDesignTileRegions ?? {}),
      ...(Array.isArray(finish.roomDesignTiles) ? finish.roomDesignTiles : []),
    ].map(piece => piece?.productId));
    if (Array.isArray(finish.roomDesignTileProducts)) {
      for (const p of finish.roomDesignTileProducts) {
        if (assigned.has(p.id) && p.category === "tile" && p.tile && p.variantId) result.push(p);
      }
    }
  }
  return result;
}

export function usedTiles(rooms: Room[], history: CoverProduct[]) {
  const tiles = new Map<string, CoverProduct>();
  const add = (p?: CoverProduct) => {
    if (p?.category === "tile" && p.tile) tiles.set(tileKey(p), p);
  };
  history.forEach(add);
  for (const room of rooms)
    for (const surface of room.surfaces)
      for (const region of surface.regions) {
        add(regionProduct(region));
        Object.values(region.tileCells ?? {}).forEach((cell) => add(cell.product));
      }
  return [...tiles.values()];
}

export default function TileTray({
  items,
  current,
  apply,
}: {
  items: CoverProduct[];
  current?: CoverProduct;
  apply: (p: CoverProduct) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const el = list.current;
    if (el) el.scrollBy({ left: direction * Math.max(200, el.clientWidth - 100), behavior: "smooth" });
  }
  if (!items.length) return null;
  return (
    <section className="pc-samples" aria-label="Использованная плитка">
      <div className="pc-samples-title">
        Моя плитка <small>{items.length}</small>
        {items.length > 1 && (
          <div>
            <button aria-label="Предыдущие образцы" onClick={() => move(-1)}>
              ‹
            </button>
            <button aria-label="Следующие образцы" onClick={() => move(1)}>
              ›
            </button>
          </div>
        )}
      </div>
      <div ref={list} className="pc-samples-list">
        {items.map((p) => {
          const image = p.image || p.sourceImage || "";
          const active = !!current && tileKey(current) === tileKey(p);
          return (
            <div className="pc-sample" key={tileKey(p)}>
              <button
                className="pc-apply"
                title={[p.brand, p.name, p.article].filter(Boolean).join(" · ")}
                aria-pressed={active}
                onClick={() => {
                  if (!active) apply(p);
                }}
              >
                <img src={image} loading="lazy" alt="" />
                <span>
                  <small>{p.brand}</small>
                  <b>{p.name}</b>
                  <small>
                    {p.widthMm} × {p.heightMm} мм
                  </small>
                </span>
              </button>
              <ProductFavorite
                product={{
                  href: "/catalog/products/" + p.partner + "/" + encodeURIComponent(p.externalId),
                  name: p.name,
                  brand: p.brand,
                  article: p.article,
                  image: p.sourceImage || image,
                }}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
