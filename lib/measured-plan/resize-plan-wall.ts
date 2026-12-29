import { length, setWallLength, type MeasureDoc } from "./measure-model";
import { withAutomaticFloor } from "./measure-auto-floor";
import { detectedRooms } from "./measure-rooms";
import { clearWallDimension } from "./measure-clear-wall";

// Overview labels show axis lengths. Keep each shared corner connected, even for
// walls previously set to extend their free end from the inspector.
export function resizePlanWall(doc: MeasureDoc, id: string, mm: number) {
  const target = doc.walls.find((w) => w.id === id);
  if (!target) throw Error("Стена не найдена");
  if (Math.round(length(target)) === mm) return doc;
  const base =
    target.cornerMode === "extend"
      ? { ...doc, walls: doc.walls.map((w) => (w === target ? { ...w, cornerMode: "move" as const } : w)) }
      : doc;
  const next = setWallLength(base, id, mm);
  const updated = next.walls.find((w) => w.id === id)!;
  updated.cornerMode = target.cornerMode;
  if (Math.round(length(updated)) !== mm) throw Error("Не удалось задать эту длину");
  for (const [i, wall] of next.walls.entries()) {
    const old = doc.walls[i];
    if (Math.abs(length(wall) - length(old)) < 0.01) continue;
    if (
      length(wall) < 100 ||
      length(wall) > 50000 ||
      (wall.b[0] - wall.a[0]) * (old.b[0] - old.a[0]) + (wall.b[1] - wall.a[1]) * (old.b[1] - old.a[1]) <= 0
    )
      throw Error("Соседняя стена станет слишком короткой");
    const openings = next.openings.filter((o) => o.wallId === wall.id).sort((a, b) => b.offset - a.offset);
    if (!openings.length) continue;
    const clear = clearWallDimension(next, wall.id);
    let end = length(wall) - (clear?.endTrim ?? 0);
    for (const o of openings) {
      o.offset = Math.min(o.offset, end - o.width / 2);
      end = o.offset - o.width / 2;
    }
    if (end < (clear?.startTrim ?? 0) - 0.1) throw Error("Проёмы не помещаются на стене");
  }
  const result = withAutomaticFloor(next, doc);
  if (
    doc.floor.length &&
    (!result.floor.length || detectedRooms(result).length !== detectedRooms(doc).length)
  )
    throw Error("Размер нарушает контур помещения");
  return result;
}
