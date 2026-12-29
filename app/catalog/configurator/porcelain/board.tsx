import {levelEndpoint, profileSnapColor} from "@/lib/porcelain-profile-line";
import { useEffect, useRef, useState, useMemo, useId, type PointerEvent as ReactPointerEvent } from "react";
import { Floor2Pattern } from "@/app/planning-floor-2/floor-pattern";
import {
  floorPlacement,
  floorPolygon,
  floorRegionPath,
  editFloorPolygon,
} from "@/lib/measured-plan/measure-floor-finishes";
import { snapPatternSeams } from "@/lib/floor-2/tile-snap";
import { tileCells } from "@/lib/floor-2/tile-cells";
import { geometry } from "@/lib/floor-2/model";
import type { Point } from "@/lib/measured-plan/measure-model";
import { distance } from "@/lib/wall-decoration/surfaces";
import { areaColor, isRectangle, bounds, planFor, stripStyle, type Surface, type Strip } from "./surfaces";

type Props = {
  profileWidth: number;
  profileColor: string;
  onDrawProfile: (a: Point, b: Point) => void;
  inline?: boolean;
  pixel?: number;
  surface: Surface;
  walls?: Surface[];
  activeWall: string;
  active: boolean;
  selected: string;
  cell: string;
  mode: string;
  choose: (id: string) => void;
  selectWall: (id: string) => void;
  commit: (s: Surface, id?: string) => void;
  selectCell: (id: string, count?: number) => void;
};
type Drag = { target: string; pointer: number; start: Point; original: Surface; kind: string; index: number };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export default function Board({
  inline, profileWidth, profileColor, onDrawProfile,
  pixel,
  surface,
  walls,
  activeWall,
  active,
  selected,
  cell,
  mode,
  choose,
  selectWall,
  commit,
  selectCell,
}: Props) {
  const svg = useRef<SVGGElement>(null),
    drag = useRef<Drag | null>(null),
    preview = useRef<Surface | null>(null);
  const [draft, setDraft] = useState<Surface | null>(null),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState<Point>([0, 0]);
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  const [endPoint, setEndPoint] = useState<Point | null>(null);
  useEffect(() => {setStartPoint(null); setEndPoint(null);}, [mode, surface.id]);
  const s = draft ?? surface;
  const plan = useMemo(() => planFor(s), [s]);
  const box = bounds(s.outline),
    unit = Math.max(box.w, box.h) / 450;
  const margin = unit * 52,
    clip = useId();
  const width = (box.w + 2 * margin) / zoom,
    height = (box.h + 2 * margin) / zoom;
  const view = [box.x + (box.w - width) / 2 + pan[0], box.y + (box.h - height) / 2 + pan[1], width, height];
  const size = pixel ?? unit / zoom;
  const selectedRegion = s.regions.find((r) => r.id === selected);
  const listeners = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      listeners.current?.abort();
    },
    [],
  );
  function point(e: PointerEvent) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return [Math.round(p.x), Math.round(p.y)] as Point;
  }
  function start(e: ReactPointerEvent, kind: string, index = 0, target = selected) {
    if (drag.current || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const pointer = e.pointerId;
    const root = svg.current!;
    const startPoint = point(e.nativeEvent);
    const controller = new AbortController();
    listeners.current = controller;
    const options = { capture: true, signal: controller.signal };
    drag.current = { target, pointer, kind, index, original: surface, start: startPoint };
    preview.current = null;
    // A moving SVG edge can lose capture. Keep the gesture alive until the
    // physical release, even if the pointer is now over a different region.
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerId !== pointer) return;
        if (event.pointerType === "mouse" && event.buttons === 0) {
          finish();
          return;
        }
        move(event);
      },
      options,
    );
    window.addEventListener(
      "pointerup",
      (event) => {
        if (event.pointerId === pointer) finish(event);
      },
      options,
    );
    window.addEventListener(
      "pointercancel",
      (event) => {
        if (event.pointerId === pointer) finish(undefined, true);
      },
      options,
    );
    window.addEventListener("blur", () => finish(), options);
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") finish(undefined, true);
      },
      options,
    );
    try {
      if (kind !== "origin") root.setPointerCapture(pointer);
    } catch {
      /* Window listeners still track the drag. */
    }
  }
  function move(e: PointerEvent) {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    const p = point(e),
      delta: Point = [p[0] - g.start[0], p[1] - g.start[1]];
    if (g.kind === "pan") {
      setPan((prev) => [prev[0] - delta[0], prev[1] - delta[1]]);
      return;
    }
    if (!delta[0] && !delta[1]) {
      preview.current = null;
      setDraft(null);
      return;
    }
    if (g.kind === "origin") {
      const region = g.original.regions.find((r) => r.id === g.target);
      if (!region?.tile) return;
      const { origin } = floorPlacement(region);
      const proposed: Point = [origin[0] + delta[0], origin[1] + delta[1]];
      const scale = svg.current?.getScreenCTM();
      const tolerance = scale ? Math.min(12, 4 / Math.hypot(scale.a, scale.b)) : 0;
      const aligned = e.altKey
        ? proposed
        : snapPatternSeams(proposed, region, g.original.regions, tolerance, true).point;
      // Preserve the untouched axis and allow fine adjustments away from a matching seam.
      const shifted: Point = [aligned[0], aligned[1]];
      for (const axis of [0, 1]) {
        if (!delta[axis] || Math.abs(aligned[axis] - origin[axis]) < 0.001) shifted[axis] = proposed[axis];
      }
      const next = {
        ...g.original,
        regions: g.original.regions.map((r) => (r === region ? { ...r, origin: shifted } : r)),
      };
      preview.current = next;
      setDraft(next);
      return;
    }
    const next = structuredClone(g.original),
      r = next.regions.find((r) => r.id === selected);
    const line = next.strips.find((l) => l.id === g.target);
    const constrain = (points: Point[]): Point => {
      const b = bounds(points);
      return [
        clamp(delta[0], box.x - b.x, box.x + box.w - b.x - b.w),
        clamp(delta[1], box.y - b.y, box.y + box.h - b.y - b.h),
      ];
    };
    try {
      if (line) {
        const points = g.kind === "move" ? [line.a, line.b] : [g.index ? line.b : line.a];
        const diff = constrain(points);
        for (const pt of points) {
          pt[0] += diff[0];
          pt[1] += diff[1];
        }
        if (g.kind === "endpoint") {
          const anchor = g.index ? line.a : line.b, key = g.index ? "b" : "a";
          line[key] = levelEndpoint(anchor, line[key]).point;
        }
        if (distance(line.a, line.b) < 1) return;
      } else if (r) {
        const points =
          g.kind === "move" ? r.polygon : [r.polygon[g.index], r.polygon[(g.index + 1) % r.polygon.length]];
        const diff = constrain(points);
        const polygon = editFloorPolygon(r.polygon, g.kind === "move" ? "move" : "edge", g.index, diff);
        const winding = (pts: Point[]) =>
          Math.sign(
            pts.reduce((sum, [x, y], i) => {
              const b = pts[(i + 1) % pts.length];
              return sum + x * b[1] - b[0] * y;
            }, 0),
          );
        if (
          winding(polygon) !== winding(r.polygon) ||
          polygon.length !== r.polygon.length ||
          polygon.some(
            ([x, y]) =>
              x < box.x - 0.01 || x > box.x + box.w + 0.01 || y < box.y - 0.01 || y > box.y + box.h + 0.01,
          )
        )
          return;
        r.polygon = floorPolygon(polygon);
        if (!geometry(planFor(next), { ...r, holes: s.holes }).squareMetres) return;
      }
      preview.current = next;
      setDraft(next);
    } catch {
      /* Keep the last valid contour while the pointer crosses an opposite edge. */
    }
  }
  function finish(e?: PointerEvent, cancel = false) {
    const gesture = drag.current;
    if (!gesture) return;
    if (e) move(e);
    const value = preview.current;
    listeners.current?.abort();
    listeners.current = null;
    drag.current = null;
    preview.current = null;
    const root = svg.current;
    if (root?.hasPointerCapture(gesture.pointer)) root.releasePointerCapture(gesture.pointer);
    setDraft(null);
    if (value && !cancel) commit(value, gesture.target);
  }
  const path = floorRegionPath([[s.outline, ...s.holes]]);
  const polygon = selectedRegion?.polygon;
  const rectangle = polygon && isRectangle(polygon);
  const area = polygon && bounds(polygon);
  const label = area
    ? Math.round(area.w).toLocaleString("ru-RU") + " × " + Math.round(area.h).toLocaleString("ru-RU") + " мм"
    : "";
  function handle(p: Point, index: number, kind: string) {
    return (
      <circle
        key={kind + index}
        data-handle={kind}
        cx={p[0]}
        cy={p[1]}
        r={size * 7}
        stroke="#28583e"
        fill="white"
        strokeWidth={size * 2}
        style={{ cursor: "grab" }}
        onPointerDown={(e) => start(e, kind, index)}
      />
    );
  }
  function strip(line: Strip) {
    const v = stripStyle(line);
    const pos = { x1: line.a[0], y1: line.a[1], x2: line.b[0], y2: line.b[1] };
    return (
      <g key={line.id}>
        <g clipPath={"url(#" + clip + ")"}>
          <line {...pos} stroke={draft && line.id === selected && line.a[1] === line.b[1] ? profileSnapColor : v.color} strokeWidth={v.width} />
          <line
            {...pos}
            stroke="transparent"
            strokeWidth={Math.max(v.width,16 * size)}
            cursor="move"
            onPointerDown={(e) => {
              choose(line.id);
              start(e, "move", 0, line.id);
            }}
          />
        </g>
        {active && line.id === selected && (
          <>
            {handle(line.a, 0, "endpoint")}
            {handle(line.b, 1, "endpoint")}
          </>
        )}
      </g>
    );
  }
  function cellAt(e: { clientX: number; clientY: number }, selectedRegion: Surface["regions"][number]) {
    if (!selectedRegion.tile) return;
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return;
    const { origin, angle } = floorPlacement(selectedRegion);
    const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix
        .translate(...origin)
        .rotate(angle)
        .inverse(),
    );
    const { widthMm, heightMm, jointMm } = selectedRegion.tile;
    const pitchX = widthMm + jointMm,
      pitchY = heightMm + jointMm;
    const row = Math.floor(local.y / pitchY);
    const shift =
      selectedRegion.scheme === "offset" && row % 2 ? pitchX * (selectedRegion.rowOffset ?? 1 / 3) : 0;
    const col = Math.floor((local.x - shift) / pitchX);
    if (local.x - shift - col * pitchX < widthMm && local.y - row * pitchY < heightMm) return row + ":" + col;
  }
  const drawing = (
    <g
      ref={svg}
      className={inline ? "pc-inline-floor" : undefined}
      aria-label={s.name}
      onDoubleClick={(e) => {
        if (!active || !selectedRegion?.tile || mode === "cell") return;
        // Pointer capture during a potential drag can retarget the click to the board.
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-tiled-region]");
        if (
          !hit ||
          !e.currentTarget.contains(hit) ||
          hit.getAttribute("data-tiled-region") !== selectedRegion.id
        )
          return;
        e.stopPropagation();
        e.preventDefault();
        const key = cellAt(e, selectedRegion);
        if (key) selectCell(key);
      }}
    >
      <defs>
        <clipPath id={clip}>
          <path d={path} clipRule="evenodd" />
        </clipPath>
      </defs>
      <path d={path} fill="#f1ebe1" fillRule="evenodd" stroke="#615549" strokeWidth={unit * 2} />
      {s.regions.map((r, i) => {
        const chosen = active && selected === r.id;
        return (
          <g
            key={r.id}
            data-tiled-region={r.tile ? r.id : undefined}
            style={{
              cursor:
                r.tile && mode !== "cell" ? (drag.current?.target === r.id ? "grabbing" : "grab") : "pointer",
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (r.tile && mode !== "cell") {
                if (!chosen) choose(r.id);
                start(e, "origin", 0, r.id);
                return;
              }
              if (!chosen) {
                choose(r.id);
                if (mode === "cell" && r.tile && e.button === 0) {
                  const key = cellAt(e, r);
                  if (key) {
                    const cells = tileCells(plan, { ...r, holes: s.holes });
                    if (cells.some((c) => c.key === key)) selectCell(key, cells.length);
                  }
                }
                return;
              }
              if (mode === "cell") return;
              if (i > 0 || (area && (area.w < box.w || area.h < box.h))) start(e, "move");
              else if (zoom > 1) start(e, "pan");
            }}
          >
            {r.tile || r.layout ? (
              <Floor2Pattern
                plan={plan}
                region={{ ...r, holes: s.holes }}
                outline={chosen}
                selectedCell={chosen ? cell : ""}
                onCell={chosen && mode === "cell" ? selectCell : undefined}
              />
            ) : (
              <path
                data-area={i + 1}
                d={floorRegionPath(geometry(plan, { ...r, holes: s.holes }).polygons)}
                fill={areaColor(r, i)}
                fillRule="evenodd"
                stroke={chosen ? "#28583e" : "#fffdf9"}
                strokeWidth={chosen ? 2 : 1}
                vectorEffect="non-scaling-stroke"
              />
            )}
          </g>
        );
      })}
      {walls?.map((wall, i) => {
        const [a, b] = wall.edge!;
        const len = distance(a, b),
          dx = (b[1] - a[1]) / len,
          dy = (a[0] - b[0]) / len;
        const x = (a[0] + b[0]) / 2 + dx * unit * 22,
          y = (a[1] + b[1]) / 2 + dy * unit * 22;
        const on = activeWall === wall.id;
        return (
          <g
            key={wall.id}
            role="button"
            tabIndex={0}
            aria-label={"Открыть " + wall.name}
            style={{ cursor: "pointer" }}
            onClick={() => selectWall(wall.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter") selectWall(wall.id);
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <line
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              stroke={on ? "#28583e" : "#897e71"}
              strokeWidth={unit * 5}
            />
            <circle
              cx={x}
              cy={y}
              r={unit * 13}
              fill={on ? "#28583e" : "#fffdf9"}
              stroke="#28583e"
              strokeWidth={unit}
            />
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={unit * 13}
              fill={on ? "white" : "#28583e"}
            >
              {i + 1}
            </text>
          </g>
        );
      })}
      {active && polygon && area && mode === "select" && (
        <>
          {rectangle &&
            polygon.map((a, i) => {
              const b = polygon[(i + 1) % polygon.length],
                horizontal = Math.abs(a[1] - b[1]) < 0.01;
              const position = { x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
              return (
                <g key={i} className="pc-area-edge">
                  <line {...position} stroke="#28583e" strokeWidth={size * 2} pointerEvents="none" />
                  <line
                    {...position}
                    data-edge={i}
                    stroke="transparent"
                    strokeWidth={Math.min(size * 14, (horizontal ? area.h : area.w) * 0.32)}
                    cursor={horizontal ? "ns-resize" : "ew-resize"}
                    onPointerDown={(e) => start(e, "edge", i)}
                  />
                </g>
              );
            })}
          <g
            pointerEvents="none"
            transform={`translate(${area.x + area.w / 2} ${area.y + area.h / 2}) scale(${size})`}
          >
            <rect x={-70} y={-13} width={140} height={26} rx={7} fill="#fffdf9" stroke="#28583e" />
            <text
              data-area-size=""
              fill="#28583e"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={13}
              fontWeight={600}
            >
              {label}
            </text>
          </g>
        </>
      )}
      {s.strips.map(strip)}
      {active && mode === "profile" && <g>
        <path d={path} fill="transparent" fillRule="evenodd" style={{cursor:"crosshair"}}
          onPointerDown={e => {
            if(e.button !== 0) return;
            e.preventDefault(); e.stopPropagation();
            const p = point(e.nativeEvent);
            if (!startPoint) { setStartPoint(p); setEndPoint(p); }
            else if(distance(startPoint,p)>=1) onDrawProfile(startPoint,levelEndpoint(startPoint,p).point);
          }}
          onPointerMove={e => { if(startPoint) setEndPoint(levelEndpoint(startPoint,point(e.nativeEvent)).point); }}
        />
        {startPoint && endPoint && <g pointerEvents="none" clipPath={"url(#"+clip+")"}>
          <line x1={startPoint[0]} y1={startPoint[1]} x2={endPoint[0]} y2={endPoint[1]} stroke={startPoint[1]===endPoint[1] ? profileSnapColor : profileColor} strokeWidth={profileWidth}/>
          <circle cx={startPoint[0]} cy={startPoint[1]} r={4*size} fill={profileColor}/>
        </g>}
      </g>}
    </g>
  );
  if (inline) return drawing;
  return (
    <div className="pc-drawing">
      <svg aria-label={s.name} viewBox={view.join(" ")} onPointerDown={(e) => start(e, "pan")}>
        {drawing}
      </svg>
      <div className="pc-zoom">
        <button
          aria-label="Уменьшить"
          onClick={() => {
            setZoom(Math.max(1, zoom / 1.3));
            if (zoom <= 1.3) setPan([0, 0]);
          }}
        >
          −
        </button>
        <button
          title="Вписать в экран"
          onClick={() => {
            setZoom(1);
            setPan([0, 0]);
          }}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button aria-label="Увеличить" onClick={() => setZoom(Math.min(6, zoom * 1.3))}>
          +
        </button>
      </div>
    </div>
  );
}
