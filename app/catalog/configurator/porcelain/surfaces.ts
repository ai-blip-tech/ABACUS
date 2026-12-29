import { blankDoc, type MeasureDoc, type Point } from "@/lib/measured-plan/measure-model";
import { floorPolygon } from "@/lib/measured-plan/measure-floor-finishes";
import { type Floor2Region } from "@/lib/floor-2/model";
import { wallSurfaces, distance, inside } from "@/lib/wall-decoration/surfaces";
import { detectedRooms } from "@/lib/measured-plan/measure-rooms";
import profiles from "@/lib/decaro/variants.json";
export { profiles };
export type Strip = { id: string; variant: string; color?: string; widthMm?: number; face: number; a: Point; b: Point };
export function stripStyle(strip: Strip) {
  const legacy = profiles.find(v => v.id === strip.variant);
  return { color: strip.color ?? legacy?.hex ?? "#545454", width: strip.widthMm ?? legacy?.visibleMm[strip.face] ?? 8 };
}
export type Surface = {
  id: string;
  name: string;
  outline: Point[];
  holes: Point[][];
  edge?: [Point, Point];
  regions: (Floor2Region & { layer?: number; swatch?: number })[];
  strips: Strip[];
};
export type Room = { name: string; surfaces: Surface[] };
export const rect = (x: number, y: number, w: number, h: number): Point[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
export const bounds = (points: Point[]) => {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};
export function region(polygon: Point[], name: string): Floor2Region {
  return { id: crypto.randomUUID(), name, polygon, wood: "oak", layout: null };
}
function surface(
  id: string,
  name: string,
  outline: Point[],
  holes: Point[][] = [],
  edge?: [Point, Point],
): Surface {
  return { id, name, outline, holes, edge, regions: [region(outline, "Участок 1")], strips: [] };
}
export function planFor(s: Surface) {
  const plan = blankDoc({
    name: s.name,
    mime: "",
    hash: "",
    width: 0,
    height: 0,
    page: 1,
    pages: 1,
    method: "manual",
    image: "",
    words: [],
    pixelScale: 1,
  });
  plan.floor = s.outline;
  // Keep the displayed numbers stable when a covered area is raised.
  plan.floorRegions = s.regions
    .map((region, i) => ({ region, layer: region.layer ?? i }))
    .sort((a, b) => a.layer - b.layer)
    .map((entry) => entry.region);
  return plan;
}
export function projectRooms(plan: MeasureDoc): Room[] {
  const rooms = detectedRooms(plan);
  const walls = wallSurfaces(plan, rooms);
  return rooms
    .map((room) => {
      const floor = surface(room.id, "Пол", floorPolygon(room.polygon), room.holes);
      const faces = walls
        .filter((w) => w.roomId === room.id)
        .map((w, i) => {
          const length = distance(w.a, w.b);
          const holes = w.parts.flatMap((part) => {
            const wall = plan.walls.find((item) => item.id === part.wallId)!;
            const axis = distance(wall.a, wall.b);
            return plan.openings
              .filter((o) => o.wallId === part.wallId)
              .flatMap((o) => {
                const center = wall.a.map((v, k) => v + ((wall.b[k] - v) * o.offset) / axis);
                const x =
                  ((center[0] - w.a[0]) * (w.b[0] - w.a[0]) + (center[1] - w.a[1]) * (w.b[1] - w.a[1])) /
                  length;
                const bottom = w.heightMm - (o.sill ?? 0);
                const top = o.toCeiling ? 0 : Math.max(0, bottom - (o.height ?? w.heightMm));
                const left = Math.max(0, x - o.width / 2),
                  right = Math.min(length, x + o.width / 2);
                return right > left && bottom > top && (right - left) * (bottom - top) >= 10000
                  ? [rect(left, top, right - left, bottom - top)]
                  : [];
              });
          });
          return surface(w.id, "Стена " + (i + 1), rect(0, 0, length, w.heightMm), holes, [w.a, w.b]);
        });
      return { name: room.name, surfaces: [floor, ...faces] };
    })
    .filter((room) => room.surfaces.length > 1);
}
// Split at contour intersections so doorways and concave rooms don't inflate the length.
export function profileLength(s: Surface, strip: Strip) {
  return profileSegments(s,strip).reduce((sum,length)=>sum+length,0);
}
export function profileSegments(s: Surface, strip: Strip) {
  return visibleProfileLines(s, strip).map(({a,b}) => distance(a,b));
}
export function visibleProfileLines(s: Surface, { a, b }: Strip) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    length = distance(a, b);
  if (!length) return [];
  const cuts = [0, 1];
  for (const ring of [s.outline, ...s.holes])
    ring.forEach(([x, y], i) => {
      const next = ring[(i + 1) % ring.length],
        ex = next[0] - x,
        ey = next[1] - y;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-8) return;
      const t = ((x - a[0]) * ey - (y - a[1]) * ex) / det,
        u = ((x - a[0]) * dy - (y - a[1]) * dx) / det;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
    });
  cuts.sort((x, y) => x - y);
  const segments:{a:Point;b:Point}[]=[];
  const at = (t:number):Point => [a[0]+dx*t,a[1]+dy*t];
  for (let i = 1; i < cuts.length; i++) {
    const t = (cuts[i] + cuts[i - 1]) / 2;
    if (
      [-0.001, 0.001].some((offset) => {
        const p: Point = [a[0] + dx * t + (dy * offset) / length, a[1] + dy * t - (dx * offset) / length];
        return inside(p, s.outline) && !s.holes.some((h) => inside(p, h));
      })
    )
      if(cuts[i]>cuts[i-1]) segments.push({a:at(cuts[i-1]),b:at(cuts[i])});
  }
  return segments;
}

export function isRectangle(polygon: Point[]) {
  return (
    polygon.length === 4 &&
    polygon.every(([x, y], i) => {
      const b = polygon[(i + 1) % 4];
      return Math.abs(x - b[0]) < 0.01 || Math.abs(y - b[1]) < 0.01;
    })
  );
}

const areaPalette = ["#b9d8c7", "#f0c4a8", "#b2d0eb", "#dec3ed", "#f4db91", "#9ad8d8", "#edacb9", "#cedf99"];
export function areaColor(r: Surface["regions"][number], index: number) {
  const slot = r.swatch ?? index;
  return areaPalette[slot] ?? `hsl(${(slot * 137.508) % 360} 57% 75%)`;
}
