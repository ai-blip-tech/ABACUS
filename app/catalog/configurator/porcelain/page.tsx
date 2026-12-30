"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import type { MeasureDoc, Point } from "@/lib/measured-plan/measure-model";
import dynamic from "next/dynamic";
import { readPlannerWallFinish, type PlannerWallFinish } from "@/lib/planning-plan/wall-finishes";
import type { PlannerScene } from "@/lib/planning-plan/planner-sync";
import { detectedRooms, type DetectedRoom } from "@/lib/measured-plan/measure-rooms";
import PrintButton from "./print-button";
import { LayoutHistoryButtons } from "./layout-history-buttons";
import { layoutNoticeDuration, useLayoutNotice } from "./use-layout-notice";
import { SaveLayoutButton } from "./named-layout-controls";
import { writeLayout, type LayoutDraft as Draft } from "./layout-library";
import Planner from "./planner";
import TileTray, { usedTiles, tileKey, wallSamples } from "./tile-tray";
import TileChoices from "./tile-choices";
import { Floor2Catalog } from "@/app/planning-floor-2/floor-catalog";
import { floorTextureUrl } from "@/app/measured-plan/editor/floor-tile-card";
import {
  assignProduct,
  regionProduct,
  geometry,
  suggestLayout,
  type CoverProduct,
  type Floor2Region,
} from "@/lib/floor-2/model";
import { rotateCell, replaceCell, tileCells } from "@/lib/floor-2/tile-cells";

import {
  bounds,
  areaColor,
  isRectangle,
  planFor,
  stripStyle, visibleProfileLines,
  profileLength,
  rect,
  region,
  type Room,
  type Surface,
  type Strip,
} from "./surfaces";
import Board from "./board";
import ProfileWidth from "./profile-width";
import "@/app/planning-floor-2/floor-2.css";

import "./editor.css";
import "./add-action.css";

const WallWalk = dynamic(() => import("./wall-walk"), { ssr: false, loading: () => <div className="pc-loading">Открываем вид из глаз…</div> });
function wallFinishes(scene: PlannerScene) {
  const finishes: Record<string, PlannerWallFinish> = {};
  for (const node of Object.values(scene.nodes)) {
    if (node.type === "wall" && node.metadata?.roomDesignId)
      finishes[node.metadata.roomDesignId] = readPlannerWallFinish(node.metadata);
  }
  return finishes;
}
function initial(rooms: Room[]): Draft {
  return { rooms, index: 0, wall: 1, side: 0, selected: rooms[0].surfaces[0].regions[0]?.id ?? "" };
}
function Field({
  label,
  value,
  change,
  min = 0,
  max = 20000,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        key={value}
        type="number"
        min={min}
        max={max}
        step="any"
        defaultValue={Math.round(value * 10) / 10}
        onBlur={(e) => {
          const v = e.currentTarget.valueAsNumber;
          if (Number.isFinite(v) && v >= min && v <= max && v !== value) change(v);
          else e.currentTarget.value = String(value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
const schemes = [
  ["straight", "Прямая"],
  ["offset", "Со смещением"],
  ["diagonal", "Диагональная"],
] as const;
export default function Porcelain() {
  const [layout, setLayout] = useState<{
    plan: MeasureDoc;
    rooms: Room[];
    name: string;
    storageKey: string;
  }>();
  const [walk, setWalk] = useState<MeasureDoc & { floorProfileLines?: {a:Point;b:Point;color:string;width:number}[]; walkStartRoom?: DetectedRoom }>();
  const rooms = layout?.rooms,
    storageKey = layout?.storageKey;
  function back() {
    setLayout(undefined);

    set(undefined);
    key("");
    resetTools();
    open(false);
    notify("");
    past.current = [];
    future.current = [];
  }
  const [data, set] = useState<Draft>(),
    [storage, key] = useState("");
  const [message, notify] = useLayoutNotice(layoutNoticeDuration);
  const [mode, tool] = useState("select"),
    [cell, pick] = useState(""),
    [catalog, open] = useState(false);
  const [samples, setSamples] = useState<CoverProduct[]>([]);
  function rememberTile(product: CoverProduct) {
    setSamples(old => old.some(item => tileKey(item) === tileKey(product)) ? old : [...old, product]);
  }
  const [profileWidth, setProfileWidth] = useState(8);
  const [profileColor, setProfileColor] = useState("#545454");
  const past = useRef<Draft[]>([]),
    future = useRef<Draft[]>([]);
  useEffect(() => {
    if (!rooms || !storageKey) return;
    const planFinishes: Record<string, PlannerWallFinish> = {};
    for (const wall of layout?.plan.walls ?? []) {
      if (wall.plannerFinish) planFinishes[wall.id] = wall.plannerFinish;
    }
    setSamples(usedTiles(rooms, wallSamples(planFinishes)));
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const { samples: history = [], ...saved }: Draft & { samples?: CoverProduct[] } = JSON.parse(stored);
        setSamples(usedTiles(saved.rooms, [...history, ...wallSamples({...planFinishes, ...saved.finishes})]));
        const shape = (list: Room[]) =>
          JSON.stringify(list.map((r) => r.surfaces.map((s) => [s.id, s.outline, s.holes])));
        if (shape(saved.rooms) === shape(rooms)) {
          saved.rooms.forEach((r, i) => (r.name = rooms[i].name));
          const floor = saved.rooms[saved.index].surfaces[0];
          set({
            ...saved,
            side: 0,
            selected: floor.regions.find((r) => r.id === saved.selected)?.id ?? floor.regions[0]?.id ?? "",
          });

          key(storageKey);
          return;
        }
        const previous = new Map(saved.rooms.flatMap((r) => r.surfaces.map((s) => [s.id, s] as const)));
        const updated = rooms.map((room) => ({
          ...room,
          surfaces: room.surfaces.map((s) => {
            const old = previous.get(s.id);
            return old && JSON.stringify(old.outline) === JSON.stringify(s.outline)
              ? { ...s, regions: old.regions, strips: old.strips }
              : s;
          }),
        }));
        set({ ...initial(updated), finishes: saved.finishes });
        key(storageKey);
        notify("План изменился. Раскладка сохранена для поверхностей с прежним контуром и идентификатором.");
        return;
      }
    } catch {
      notify("Не удалось загрузить черновик раскладки.");
    }
    set(initial(rooms));
    key(storageKey);
  }, [rooms, storageKey, layout?.plan.walls]);
  function save(d: Draft) {
    try {
      localStorage.setItem(storage, JSON.stringify({ ...d, samples }));
    } catch {
      notify("В браузере не хватает места для сохранения.");
    }
  }
  useEffect(() => {
    if (data && storage) save(data);
  }, [data, storage, samples]);
  const current = data?.rooms[data.index].surfaces[data.side];
  const selected = current?.regions.find((r) => r.id === data?.selected);
  const covered = useMemo(() => {
    if (!current) return new Set<string>();
    const plan = planFor(current);
    return new Set(
      current.regions
        .filter((r) => geometry(plan, { ...r, holes: current.holes }).squareMetres === 0)
        .map((r) => r.id),
    );
  }, [current]);
  const quantity = useMemo(() => {
    if (!current || !selected?.tile) return null;
    const plan = planFor(current),
      r = { ...selected, holes: current.holes };
    try {
      return { count: tileCells(plan, r).length, area: geometry(plan, r).squareMetres };
    } catch {
      return null;
    }
  }, [current, selected]);
  const copiedTile = useRef<CoverProduct | null>(null);
  useEffect(() => {
    if (!data || !current || !selected?.tile || !cell || mode !== "cell" || catalog) return;
    const target = selected;
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        !["KeyC", "KeyV"].includes(event.code)
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,select,[contenteditable="true"],dialog')
      )
        return;
      if (window.getSelection()?.toString()) return;
      const product = target.tileCells?.[cell]?.product ?? regionProduct(target);
      if (!product) return;
      if (event.code === "KeyC") {
        event.preventDefault();
        copiedTile.current = product;
        notify("Скопировано: " + product.name + " · " + product.widthMm + " × " + product.heightMm + " мм");
        return;
      }
      const source = copiedTile.current;
      if (!source) return;
      event.preventDefault();
      if (event.repeat) return;
      try {
        if (tileKey(source) === tileKey(product)) {
          notify("На этой плите уже выбран тот же дизайн.");
          return;
        }
        change(replaceCell(target, cell, source));
        notify("Дизайн плиты заменён.");
      } catch {
        notify(
          "Размеры не совпадают. Скопировано " +
            source.widthMm +
            " × " +
            source.heightMm +
            " мм, выбрано " +
            product.widthMm +
            " × " +
            product.heightMm +
            " мм.",
        );
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  if (!data || !current) return <Planner next={setLayout} />;
  const state = data,
    s = current,
    room = state.rooms[state.index],
    wall = room.surfaces[state.wall];
  const strip = s.strips.find((l) => l.id === state.selected);

  const tile = selected?.tile;
  function commit(next: Draft) {
    past.current = [...past.current.slice(-39), state];
    future.current = [];
    set(next);
  }
  function resetTools() {
    pick("");
    tool("select");
  }
  function restore(undo: boolean) {
    const stack = undo ? past : future,
      other = undo ? future : past;
    const previous = stack.current.pop();
    if (previous) {
      other.current.push(state);
      set(previous);
      resetTools();

    }
  }
  function update(next: Surface, id = state.selected) {
    const surfaces = room.surfaces.map((item) => (item.id === next.id ? next : item));
    commit({
      ...state,
      selected: id,
      rooms: state.rooms.map((r) => (r === room ? { ...room, surfaces } : r)),
    });
  }
  function change(r: Floor2Region) {
    update({
      ...s,
      regions: s.regions.map((old) =>
        old.id === r.id ? { ...r, layer: old.layer, swatch: old.swatch } : old,
      ),
    });
  }
  const canEditCell = !!quantity && quantity.count <= 3500;
  function selectTile(key: string, count?: number) {
    if (count === undefined ? !canEditCell : count > 3500) {
      notify("Для выбора отдельной плиты уменьшите участок до 3500 плит.");
      return;
    }

    tool("cell");
    pick(key);
  }
  function applyTile(product: CoverProduct) {
    if (!selected || covered.has(selected.id)) {
      notify("Выберите видимый участок для укладки плитки.");
      return;
    }
    try {
      change(cell ? replaceCell(selected, cell, product) : assignProduct(selected, product));
      rememberTile(product);

      open(false);
      resetTools();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Не удалось применить плитку.");
    }
  }
  function editStrip(patch: Partial<Strip>) {
    update({ ...s, strips: s.strips.map((l) => (l === strip ? { ...l, ...patch } : l)) });
  }
  function choose(side: number, id = room.surfaces[side].regions[0]?.id ?? "") {

    set({ ...state, side, wall: side || state.wall, selected: id });
    resetTools();

  }
  const nextLayer = s.regions.reduce((max, r, i) => Math.max(max, r.layer ?? i), -1) + 1;
  const areaIndex = selected ? s.regions.indexOf(selected) : -1;
  const sectionName = "Участок " + (areaIndex + 1);
  const trimmed = areaIndex === 0 && JSON.stringify(selected?.polygon) !== JSON.stringify(s.outline);
  function openWall(id: string) {
    const index = room.surfaces.findIndex((surface) => surface.id.includes(id + "."));
    if (index > 0) choose(index);
    else notify("Выберите помещение, к которому относится стена.");
  }
  function addArea() {
    const b = bounds(s.outline);
    const next = region(s.outline, "Участок " + (s.regions.length + 1));
    const used = new Set(s.regions.map((r, i) => r.swatch ?? i));
    let swatch = 0;
    while (used.has(swatch)) swatch++;
    if (s.regions.length) {
      // Avoid stacking identical new rectangles. Prefer open space before covering another area.
      const plan = planFor(s);
      const occupied = s.regions.map((r) => bounds(r.polygon));
      let best = -Infinity;
      for (const f of [0.5, 0.32, 0.2]) {
        const w = b.w * f,
          h = b.h * f;
        if (w * h < 10000) continue;
        for (const u of [0.5, 0, 1, 0.25, 0.75])
          for (const v of [0.5, 0, 1, 0.25, 0.75]) {
            const x = b.x + u * (b.w - w),
              y = b.y + v * (b.h - h);
            const polygon = rect(x, y, w, h);
            const overlap = occupied.reduce((sum, a, i) => {
              if (!i && a.w === b.w && a.h === b.h) return sum;
              return (
                sum +
                Math.max(0, Math.min(a.x + a.w, x + w) - Math.max(a.x, x)) *
                  Math.max(0, Math.min(a.y + a.h, y + h) - Math.max(a.y, y))
              );
            }, 0);
            const scoreLimit = w * h - 1.5 * overlap;
            if (scoreLimit <= best + 0.01) continue;
            const visible = geometry(plan, { ...next, polygon, holes: s.holes }).squareMetres * 1e6;
            if (visible < 10000) continue;
            const score = visible - 1.5 * overlap;
            if (score > best + 0.01) {
              best = score;
              next.polygon = polygon;
            }
          }
      }
      if (best === -Infinity) {
        notify("Недостаточно места для участка.");
        return;
      }
    }
    update({ ...s, regions: [...s.regions, { ...next, swatch, layer: nextLayer }] }, next.id);
    resetTools();

  }
  function addProfile(a: Point, b: Point) {
    const line: Strip = { id: crypto.randomUUID(), variant: "line", color: profileColor, widthMm:profileWidth, face: 0, a, b };
    update({ ...s, strips: [...s.strips, line] }, line.id);
    resetTools();
  }
  function removeArea(index: number) {
    const regions = s.regions
      .map((r, i) => ({ ...r, layer: r.layer ?? i, swatch: r.swatch ?? i }))
      .filter((_, i) => i !== index);
    const id =
      regions.find((r) => r.id === state.selected)?.id ??
      regions[Math.min(index, regions.length - 1)]?.id ??
      "";
    update({ ...s, regions }, id);
    resetTools();
  }
  function removeProfile() {
    update({ ...s, strips: s.strips.filter((l) => l !== strip) }, s.regions[0]?.id ?? "");
    resetTools();

  }
  function board(item: Surface, side: number) {
    const b = bounds(item.outline);
    return (
      <section key={item.id} className={"pc-board " + (state.side === side ? "active" : "")}>
        <header>
          <button onClick={() => choose(side)}>{side ? item.name : "Вид сверху"}</button>
          <span>
            {Math.round(b.w)} × {Math.round(b.h)} мм
          </span>
        </header>
        <Board
          surface={item}
          walls={side ? undefined : room.surfaces.slice(1)}
          activeWall={wall.id}
          active={side === state.side}
          selected={state.selected}
          cell={cell}
          mode={mode}
          choose={(id) => choose(side, id)}
          selectWall={(id) => choose(room.surfaces.findIndex((t) => t.id === id))}
          commit={update}
          selectCell={selectTile}
              profileWidth={profileWidth} profileColor={profileColor} onDrawProfile={addProfile}
        />
        <footer>
          {side ? (
            room.surfaces.slice(1).map((t, i) => (
              <button key={t.id} aria-label={t.name} aria-pressed={wall === t} onClick={() => choose(i + 1)}>
                {i + 1}
              </button>
            ))
          ) : (
            <span>Нажмите на номер стены, чтобы открыть развёртку</span>
          )}
        </footer>
      </section>
    );
  }
  function switchRoom(index: number) {
    if (index === state.index && state.side === 0) return;
    set({ ...state, ...initial([state.rooms[index]]), rooms: state.rooms, index });

    resetTools();
  }
  async function printProposal(snapshot?: () => Promise<PlannerScene>, reportError: (message: string) => void = notify) {
    if (!layout) return;
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      reportError("Разрешите открытие новой вкладки для печати.");
      return;
    }
    try {
      tab.opener = null;
      const finishes = snapshot ? wallFinishes(await snapshot()) : state.finishes;
      tab.sessionStorage.setItem(
        "porcelain:proposal",
        JSON.stringify({ name: layout.name, plan: { ...layout.plan, walls: layout.plan.walls.map(w => ({ ...w, plannerFinish: finishes?.[w.id] ?? w.plannerFinish })) }, rooms: state.rooms }),
      );
      tab.location.replace("/catalog/configurator/porcelain/specification");
    } catch (error) {
      tab.close();
      reportError("Не удалось открыть предложение. " + (error instanceof Error ? error.message : "Повторите попытку."));
    }
  }
  async function saveNamed(name:string, scene?:PlannerScene) {
    if (!layout) throw Error("Откройте планировку.");
    const draft = scene ? {...state, finishes:wallFinishes(scene)} : state;
    await writeLayout({id:layout.plan.source.hash, name, plan:{...layout.plan,name}, layout:{...draft,samples:usedTiles(draft.rooms, [...samples, ...wallSamples(draft.finishes)])}});
    if (scene) set(draft);
    setLayout(previous => previous && previous.name !== name ? {...previous,name} : previous);
  }
  const tools = (
    <>
      <button onClick={back}>← К планировке</button>
      {state.side > 0 && <button onClick={() => choose(0)}>← К раскладке на полу</button>}
      <LayoutHistoryButtons canUndo={!!past.current.length} canRedo={!!future.current.length} onChange={direction => restore(direction === "undo")} />
      <SaveLayoutButton id={layout!.plan.source.hash} save={saveNamed} notify={notify} />
      <PrintButton onClick={() => void printProposal()} />
    </>
  );
  const floor = (pixel: number) =>
    state.side
      ? null
      : state.rooms.map((r, index) => {
          const surface = r.surfaces[0],
            active = index === state.index;
          return (
            <Board
              key={surface.id}
              inline
              pixel={pixel}
              surface={surface}
              active={active}
              activeWall=""
              selected={active ? state.selected : ""}
              cell={active ? cell : ""}
              mode={active ? mode : "select"}
              choose={(id) => {
                if (active) choose(0, id);
                else {
                  switchRoom(index);
                  set((prev) => prev && { ...prev, selected: id });
                }
              }}
              selectWall={() => {}}
              commit={(next, id) => {
                if (active) update(next, id);
                else
                  commit({
                    ...state,
                    index,
                    side: 0,
                    wall: 1,
                    selected: id ?? "",
                    rooms: state.rooms.map((item, i) =>
                      i === index ? { ...item, surfaces: [next, ...item.surfaces.slice(1)] } : item,
                    ),
                  });
              }}
              selectCell={selectTile}
              profileWidth={profileWidth} profileColor={profileColor} onDrawProfile={addProfile}
            />
          );
        });
  const elevation = state.side ? <div className="pc-editor pc-elevation">{board(s, state.side)}</div> : null;
  const panel = (
    <div className="pc-editor pc-inline-panel">
      <div className="pc-panel">
        <h2>{state.side ? s.name + " · Раскладка" : "Раскладка на полу"}</h2>
        {state.rooms.length > 1 && (
          <select
            aria-label="Помещение"
            value={state.index}
            onChange={(e) => {
              const index = Number(e.target.value);
              set({ ...state, ...initial([state.rooms[index]]), rooms: state.rooms, index });

              resetTools();
            }}
          >
            {state.rooms.map((r, i) => (
              <option key={i} value={i}>
                {r.name}
              </option>
            ))}
          </select>
        )}
            <div className="pc-area-actions">
              <strong>Участки</strong>
              <button className="pc-add-action" onClick={addArea}>+ Добавить участок</button>
            </div>
            <ul className="pc-area-list" aria-label="Участки">
              {s.regions.map((r, i) => (
                <li key={r.id} data-current={r.id === selected?.id}>
                  <button
                    type="button"
                    aria-pressed={r.id === selected?.id}
                    aria-label={"Участок " + (i + 1)}
                    onClick={() => choose(state.side, r.id)}
                  >
                    {r.tile ? (
                      <img src={floorTextureUrl(r.tile)} alt="" />
                    ) : (
                      <span style={{ background: areaColor(r, i) }} />
                    )}
                    Участок {i + 1}
                    {covered.has(r.id) && <small>Перекрыт</small>}
                  </button>
                  <button
                    type="button"
                    aria-label={"Удалить участок " + (i + 1)}
                    title={"Удалить участок " + (i + 1)}
                    onClick={() => removeArea(i)}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="17"
                      height="17"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
            {!s.regions.length && <p>Добавьте участок, чтобы выбрать плитку.</p>}
        {selected && covered.has(selected.id) && (
          <>
            <p className="pc-step">
              Этот участок закрыт другими. Чтобы увидеть его на плане и выбрать плитку, переместите его на
              передний план.
            </p>
            <button
              className="primary"
              onClick={() =>
                update({
                  ...s,
                  regions: s.regions.map((r) => (r === selected ? { ...r, layer: nextLayer } : r)),
                })
              }
            >
              Вывести на передний план
            </button>
          </>
        )}
        {selected && !covered.has(selected.id) && (
          <>
            {areaIndex > 0 && !isRectangle(selected.polygon) && (
              <button
                onClick={() => {
                  const b = bounds(selected.polygon);
                  change({ ...selected, polygon: rect(b.x, b.y, b.w, b.h) });
                }}
              >
                Выровнять участок по прямоугольнику
              </button>
            )}
            {trimmed && (
              <button onClick={() => change({ ...selected, polygon: s.outline })}>
                Восстановить границы
              </button>
            )}
            {!tile && (
              <p className="pc-step">
                {isRectangle(selected.polygon) ? "Потяните за сторону, чтобы изменить размер. " : ""}Выберите
                плитку ниже или откройте каталог. Она сразу появится на выбранном участке.
              </p>
            )}
            {tile && (
              <div className="pc-material">
                <img src={floorTextureUrl(tile)} alt="" />
                <div>
                  <small>{tile.brand}</small>
                  <b>{tile.name}</b>
                  <span>
                    {tile.widthMm} × {tile.heightMm} мм
                  </span>
                </div>
              </div>
            )}
            <button
              className={tile ? "primary" : "rd-gradient-button pc-choose-tile"}
              onClick={() => {
                resetTools();
                open(true);
              }}
            >
              {tile ? "Заменить плитку" : "Выбрать плитку из каталога"}
            </button>
            {!tile && <TileChoices samples={samples} onChoose={applyTile} />}
            {tile && (
              <>
                <h3>Раскладка</h3>
                <div className="pc-schemes">
                  {schemes.map(([scheme, label]) => (
                    <button
                      key={scheme}
                      aria-pressed={selected.scheme === scheme}
                      onClick={() => {
                        resetTools();
                        change({ ...selected, scheme, angle: scheme === "diagonal" ? 45 : 0 });
                      }}
                    >
                      <i className={scheme} />
                      {label}
                    </button>
                  ))}
                </div>
                {selected.scheme === "offset" && (
                  <label>
                    Смещение ряда
                    <select
                      value={selected.rowOffset}
                      onChange={(e) => change({ ...selected, rowOffset: Number(e.target.value) })}
                    >
                      <option value={1 / 3}>⅓</option>
                      <option value={0.5}>½</option>
                      <option value={0.25}>¼</option>
                    </select>
                  </label>
                )}
                <button onClick={() => change({ ...selected, angle: ((selected.angle ?? 0) + 90) % 360 })}>
                  Повернуть 90°
                </button>
                <button
                  onClick={() => {
                    try {
                      const optimized = suggestLayout(planFor(s), { ...selected, holes: s.holes });
                      resetTools();
                      if (
                        optimized.angle === (selected.angle ?? 0) &&
                        optimized.origin?.every((v, i) => v === (selected.origin?.[i] ?? 0))
                      ) {
                        notify("Текущая раскладка уже оптимальна среди проверенных вариантов.");
                        return;
                      }
                      change({ ...optimized, holes: undefined });
                    } catch (error) {
                      notify(error instanceof Error ? error.message : "Не удалось подобрать раскладку.");
                    }
                  }}
                >
                  Оптимальная раскладка
                </button>
                <div className="pc-row">
                  <Field
                    label="Шов, мм"
                    min={0.5}
                    max={20}
                    value={tile.jointMm}
                    change={(v) => change({ ...selected, tile: { ...tile, jointMm: v } })}
                  />
                  <label>
                    Затирка
                    <input
                      aria-label="Затирка"
                      type="color"
                      value={tile.grout}
                      onChange={(e) => change({ ...selected, tile: { ...tile, grout: e.target.value } })}
                    />
                  </label>
                </div>
                <button
                  disabled={!canEditCell}
                  aria-pressed={mode === "cell"}
                  onClick={() => {
                    pick("");
                    tool(mode === "cell" ? "select" : "cell");
                  }}
                >
                  Отдельная плита
                </button>
                {mode === "cell" &&
                  (cell ? (
                    <div className="pc-row">
                      <button onClick={() => change(rotateCell(selected, cell))}>Повернуть</button>
                      <button onClick={() => open(true)}>Заменить</button>
                    </div>
                  ) : (
                    <p>Нажмите на плиту на чертеже.</p>
                  ))}
                {state.side > 0 && (
                  <button
                    onClick={() => {
                      change(regionReset(selected));
                      resetTools();
                    }}
                  >
                    Очистить участок
                  </button>
                )}
              </>
            )}
          </>
        )}
        <button className="pc-add-action" aria-pressed={mode === "profile"} onClick={() => {
          pick(""); tool(mode === "profile" ? "select" : "profile");
          if (strip) {setProfileColor(stripStyle(strip).color);setProfileWidth(stripStyle(strip).width);}
        }}>{mode === "profile" ? "Отменить рисование" : "+ Добавить профиль"}</button>
        {mode === "profile" && <small>Укажите начало и конец линии на плане.</small>}
        {(mode === "profile" || strip) && <label>Цвет профиля
          <input type="color" value={mode === "profile" || !strip ? profileColor : stripStyle(strip).color}
            onChange={e => {setProfileColor(e.target.value); if (strip && mode !== "profile") editStrip({color:e.target.value});}} />
        </label>}
        {(mode === "profile" || strip) && <ProfileWidth value={strip && mode !== "profile" ? stripStyle(strip).width : profileWidth}
          change={mm=>{setProfileWidth(mm);if(strip && mode!=="profile")editStrip({variant:"line",widthMm:mm,color:stripStyle(strip).color,face:0});}}/>}
        {strip && mode !== "profile" && <button onClick={removeProfile}>Удалить профиль</button>}
        {((state.side > 0 && selected) || strip) && (
          <div className="pc-summary">
            <span>{selected ? sectionName : "Профиль"}</span>
            {quantity && (
              <strong>
                {quantity.area.toFixed(2).replace(".", ",")} м² · {quantity.count} плит с подрезкой
              </strong>
            )}
            {strip && <strong>{Math.round(profileLength(s, strip))} мм</strong>}
          </div>
        )}
        {state.side === 0 && (
          <div className="pc-start">
            <button
              className="rd-gradient-button"
              type="button"
              onClick={(e) => {
                e.currentTarget.closest(".measure-properties")?.scrollTo({ top: 0 });
                if (layout) setWalk({
                  ...layout.plan,
                  walls: layout.plan.walls.map(w => ({ ...w, plannerFinish: state.finishes?.[w.id] ?? w.plannerFinish })),
                  walkStartRoom: detectedRooms(layout.plan).find(r => r.id === room.surfaces[0].id),
                  floorProfileLines: state.rooms.flatMap(({surfaces:[floor]})=>floor.strips.flatMap(strip=>
                    visibleProfileLines(floor,strip).map(segment=>({...segment,...stripStyle(strip)})))),
                  floorRegions: state.rooms.flatMap(({surfaces: [floor]}) =>
                    (planFor(floor).floorRegions ?? []).map(r => ({...r, holes: floor.holes}))),

                });
              }}
            >
              Перейти к раскладке стен <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
  if (walk && layout) {
    const saveWalls = (scene: PlannerScene) => {
      const finishes = wallFinishes(scene);
      set(prev => prev && { ...prev, finishes });
    };
    return <WallWalk samples={samples} rememberTile={rememberTile} saveNamed={saveNamed} plan={walk} name={layout.name} onChange={saveWalls} print={printProposal} close={() => setWalk(undefined)} />;
  }
  return (
    <Planner
      next={setLayout}
      surfaceEditor={{
        openWall,
        tools,
        floor,
        elevation,
        tray: (
          <TileTray
            items={samples}
            current={(cell && selected?.tileCells?.[cell]?.product) || selected?.product}
            apply={applyTile}
          />
        ),
        panel: (
          <>
            {panel}
            {message && (
              <div role="status" className="pc-message">
                {message}
              </div>
            )}
            <Floor2Catalog
              open={catalog}
              target={s.name + " · " + sectionName}
              purpose={state.side ? "wall" : "floor"}
              tileOnly
              requiredFormat={cell && tile ? tile.widthMm + "x" + tile.heightMm : ""}
              onClose={() => open(false)}
              onTry={applyTile}
            />
          </>
        ),
      }}
    />
  );
}
function regionReset(r: Floor2Region): Floor2Region {
  return { ...region(r.polygon, r.name ?? ""), id: r.id };
}
