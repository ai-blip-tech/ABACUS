import "./tile-tray.css";
import { useRef } from "react";
import ProductFavorite from "@/app/catalog/product-favorite";
import { regionProduct, type CoverProduct } from "@/lib/floor-2/model";
import type { PlannerWallFinish } from "@/lib/planning-plan/wall-finishes";
import knownTiles from "@/lib/wall-elevations/products.json";
import type { FloorTile } from "@/lib/measured-plan/measure-floor-finishes";
import type { Room } from "./surfaces";

export const tileKey = (p: CoverProduct) => JSON.stringify([p.partner, String(p.variantId).replace(p.partner + ":", ""), p.widthMm, p.heightMm]);

export function wallSamples(finishes?: Record<string, PlannerWallFinish>) {
  const result: CoverProduct[] = [];
  for (const finish of Object.values(finishes ?? {})) {
    const assigned = new Set([
      ...Object.values(finish.roomDesignTileRegions ?? {}),
      ...(Array.isArray(finish.roomDesignTiles) ? finish.roomDesignTiles : []),
    ].map(piece => piece?.productId));
    const definitions = Array.isArray(finish.roomDesignTileProducts) ? finish.roomDesignTileProducts : [];
    for (const id of assigned) {
      if (typeof id !== "string") continue;
      const p = definitions.find(item => item?.id === id) ?? knownTiles.find(item => item.id === id);
      if (!p) continue;
      if (p.category === "tile" && p.tile && p.variantId) {
        result.push(p);
        continue;
      }
      // Older wall scenes stored a flat material, with catalog dimensions in metres or mesh dimensions in mm.
      const widthMm = p.widthMm ?? Math.round(p.width * 1000);
      const heightMm = p.heightMm ?? Math.round(p.height * 1000);
      if (!p.name || !p.image || !(widthMm > 0 && heightMm > 0)) continue;
      const tile: FloorTile = {id, name:p.name, article:p.article, brand:p.brand, image:p.image, url:p.url,
        widthMm, heightMm, thicknessMm:p.thicknessMm ?? p.thickness, surfaceFinish:p.surfaceFinish ?? p.finish,
        tileShape:p.tileShape, jointMm:p.jointMm ?? 2, grout:p.grout ?? "#c8c2b6", price:p.price, priceUnit:p.priceUnit};
      const partner = p.partner || (id.includes(":") ? id.split(":")[0] : "norrmobler");
      const externalId = p.externalId || id.replace(partner + ":", "");
      result.push({...tile, tile, category:"tile", brand:p.brand || "", partner, externalId,
        variantId:p.variantId || externalId, schemes:["straight","offset","diagonal"]});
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
  placement = "floor",
}: {
  items: CoverProduct[];
  current?: CoverProduct;
  apply?: (p: CoverProduct) => void;
  placement?: "floor" | "wall";
}) {
  const list = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const el = list.current;
    if (el) el.scrollBy({ left: direction * Math.max(200, el.clientWidth - 100), behavior: "smooth" });
  }
  if (!items.length) return null;
  return (
    <section className={"pc-samples pc-samples-" + placement} aria-label="Использованная плитка">
      {placement === "wall" && <h3>Плитка проекта</h3>}
      {placement === "floor" && <div className="pc-samples-title">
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
      </div>}
      <div ref={list} className="pc-samples-list">
        {items.map((p) => {
          const image = p.image || p.sourceImage || "";
          const active = !!current && tileKey(current) === tileKey(p);
          return (
            <div className="pc-sample" key={tileKey(p)}>
              <button
                className="pc-apply"
                title={[p.brand, p.name, p.article].filter(Boolean).join(" · ")}
                disabled={!apply}
                aria-pressed={active}
                onClick={() => {
                  if (!active) apply?.(p);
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
