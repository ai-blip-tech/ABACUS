import { length, type MeasureDoc, type Point, type Wall } from "./measure-model.ts";

function onSegment(p: Point, w: Wall) {
  const dx = w.b[0] - w.a[0],
    dy = w.b[1] - w.a[1];
  const x = p[0] - w.a[0],
    y = p[1] - w.a[1];
  return Math.abs(x * dy - y * dx) < 1e-6 && x * dx + y * dy >= 0 && x * dx + y * dy <= dx * dx + dy * dy;
}

// Keep the earlier wall's axis so offsets, hinges and opening direction stay stable.
export function mergeStraightWalls(doc: MeasureDoc): MeasureDoc {
  const ends = new Map<string, Wall[]>();
  for (const wall of doc.walls)
    for (const p of [wall.a, wall.b]) {
      const key = p.join(",");
      if (!ends.has(key)) ends.set(key, []);
      ends.get(key)!.push(wall);
    }
  for (const [key, pair] of ends) {
    if (pair.length !== 2 || !pair.every((w) => w.id.startsWith("wall_measure_"))) continue;
    const [first, last] = pair;
    if (
      first.plannerFinish ||
      last.plannerFinish ||
      first.group !== last.group ||
      first.height !== last.height ||
      first.thickness !== last.thickness ||
      first.referenceLine !== last.referenceLine ||
      first.cornerMode !== last.cornerMode
    )
      continue;
    const prepend = first.a.join(",") === key;
    const joint = prepend ? first.a : first.b;
    const reverse = (last.a.join(",") === key) === prepend;
    const far = last.a.join(",") === key ? last.b : last.a;
    const merged = {
      ...first,
      a: prepend ? far : first.a,
      b: prepend ? first.b : far,
      lengthConfirmed: first.lengthConfirmed && last.lengthConfirmed,
      thicknessConfirmed: first.thicknessConfirmed && last.thicknessConfirmed,
    };
    if (!length(merged) || !onSegment(joint, merged)) continue;
    if (doc.walls.some((w) => !pair.includes(w) && onSegment(joint, w))) continue;
    const openings = doc.openings.map((o) => {
      if (o.wallId === first.id) return prepend ? { ...o, offset: length(last) + o.offset } : o;
      if (o.wallId !== last.id) return o;
      const offset = (prepend ? 0 : length(first)) + (reverse ? length(last) - o.offset : o.offset);
      const moved = { ...o, wallId: first.id, offset };
      if (reverse && o.kind === "door") {
        moved.hingesSide = o.hingesSide === "right" ? "left" : "right";
        moved.swingDirection = o.swingDirection === "outward" ? "inward" : "outward";
      }
      return moved;
    });
    const walls = doc.walls.filter((w) => w !== last).map((w) => (w === first ? merged : w));
    return mergeStraightWalls({ ...doc, walls, openings });
  }
  return doc;
}
