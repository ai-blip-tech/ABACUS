import type { MeasureDoc } from "@/lib/measured-plan/measure-model";
import { tileCells } from "@/lib/floor-2/tile-cells";
import { regionProduct, type CoverProduct } from "@/lib/floor-2/model";
import { planningToPlanner } from "@/lib/planning-plan/planner-adapter";
import { wallSurfaces } from "@/lib/wall-decoration/surfaces";
import { wallElevations } from "@/lib/wall-elevations/model.mjs";
import knownTiles from "@/lib/wall-elevations/products.json";
import { multiArea } from "@/lib/planning-plan/usable-area";
import { planFor, type Room, type Surface } from "../surfaces";

export type Project = { name: string; plan: MeasureDoc; rooms: Room[] };
export type Line = {
  id: string; name: string; brand: string; article: string; product: CoverProduct;
  count: number; cut: number; area: number; quantity: number; unit: string; price?: number;
};
type Usage = { product: CoverProduct; count: number; area: number; cut: number; location: string; method: string };
export const num = (v: number) => v.toLocaleString("ru-RU", { maximumFractionDigits: 4 });
export const money = (v?: number) =>
  v && v > 0 ? v.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽" : "По запросу";
export const cost = (line: Line) => Math.round((line.price || 0) * line.quantity * 100) / 100;
const productKey = (p: CoverProduct) => JSON.stringify([p.partner, p.variantId || p.id, p.widthMm, p.heightMm]);

function usageForSurface(s: Surface, title: string): Usage[] {
  const plan = planFor(s);
  return s.regions.flatMap((r, i) => {
    const base = regionProduct(r);
    if (!base) return [];
    const scheme = r.scheme === "offset" ? "Смещение " + (r.rowOffset === 0.5 ? "½" : r.rowOffset === 0.25 ? "¼" : "⅓")
      : r.scheme === "diagonal" ? "Диагональная" : "Прямая";
    const byProduct = new Map<string, Usage>();
    for (const cell of tileCells(plan, { ...r, holes: s.holes })) {
      const product = r.tileCells?.[cell.key]?.product ?? base;
      const key = productKey(product);
      const row = byProduct.get(key) ?? { product, count: 0, area: 0, cut: 0, location: title + " · уч. " + (i+1),
        method: scheme + " · " + num(r.angle ?? 0) + "° · шов " + num(r.tile?.jointMm ?? 2) + " мм" };
      const mm2 = multiArea(cell.visible);
      row.count++;
      row.area += mm2 / 1e6;
      if (mm2 < cell.width * cell.height - 0.1) row.cut++;
      byProduct.set(key, row);
    }
    return [...byProduct.values()];
  });
}

function summarize(rows: Usage[]) {
  const lines = new Map<string, Line>();
  for (const { product: p, count, area, cut } of rows) {
    const id = productKey(p);
    const line = lines.get(id) ?? { id, name:p.name, brand:p.brand, article:p.article || p.externalId,
      product:p, count:0, cut:0, area:0, quantity:0, unit:p.priceUnit || "м²", price:p.price };
    line.count += count;
    line.area += area;
    line.cut += cut;
    lines.set(id, line);
  }
  for (const line of lines.values()) {
    const p = line.product;
    line.quantity = line.unit === "м²" ? line.count * p.widthMm * p.heightMm / 1e6
      : line.unit.startsWith("упак") ? Math.ceil(line.count / (p.packCount || 1)) : line.count;
  }
  return [...lines.values()];
}

export function report(project: Project) {
  const floorUsage = project.rooms.flatMap(room => usageForSurface(room.surfaces[0], room.name + " · Пол"));
  const { scene } = planningToPlanner(project.plan, { assetFor: () => "" });
  for (const wall of project.plan.walls) {
    Object.assign(scene.nodes["wall_" + wall.id].metadata, wall.plannerFinish, {roomDesignProfiles: []});
  }
  const surfaces = wallSurfaces(project.plan);
  const faces = wallElevations(scene, knownTiles, {surfaces});
  const walls = project.rooms.flatMap(room => room.surfaces.slice(1).flatMap(surface => {
    const title = room.name + " · " + surface.name;
    const parts = surfaces.find(s => s.id === surface.id)?.parts ?? [];
    const drawings = faces.filter(face => face.surfaceId === surface.id && face.spec.length)
      .sort((a,b) => parts.findIndex(p => "wall_"+p.wallId === a.wallId) - parts.findIndex(p => "wall_"+p.wallId === b.wallId));
    const usage: Usage[] = drawings.length ? drawings.flatMap(face => face.spec.map((r: Usage & { product: CoverProduct & { width: number; height: number } }) => {
      const p = r.product;
      const externalId = p.externalId || p.id.replace(/^norrmobler:/, "");
      const product = { ...p, externalId, partner:p.partner || "norrmobler", variantId:p.variantId || externalId,
        widthMm:p.widthMm ?? Math.round(p.width*1000), heightMm:p.heightMm ?? Math.round(p.height*1000) };
      return { product, count:r.count, area:r.area, cut:r.cut, location:title, method:"Раскладка на стене" };
    })) : usageForSurface(surface, title);
    return usage.length ? [{ title, surface, drawings, usage, items:summarize(usage) }] : [];
  }));
  return { items:summarize([...floorUsage, ...walls.flatMap(w => w.usage)]),
    floorItems:summarize(floorUsage), floorUsage, walls };
}
