"use client";
import { useEffect, useRef, useState } from "react";
import MeasureApp, { type MeasureEditorControl } from "@/app/measured-plan/editor/measure-app";
import { manualPlanning } from "@/lib/planning-plan/model";
import type { MeasureDoc, Point } from "@/lib/measured-plan/measure-model";
import { projectRooms, rect, bounds, type Room } from "./surfaces";
import "@/app/planning-plan/planning.css";
import "@/app/planning-plan/manual-workspace.css";
import Header from "./header";
import { SavedLayouts } from "./named-layout-controls";
import type { NamedLayout } from "./layout-library";

type Example = { name: string; outline: Point[]; partitions?: [Point, Point][] };
const baths: Example[] = [
  { name: "Компактный", outline: rect(0, 0, 1600, 1900) },
  { name: "Квадратный", outline: rect(0, 0, 2300, 2300) },
  { name: "Узкий", outline: rect(0, 0, 1700, 3100) },
  {
    name: "С нишей",
    outline: [
      [0, 0],
      [1600, 0],
      [1600, 600],
      [2500, 600],
      [2500, 2600],
      [0, 2600],
    ],
  },
  {
    name: "Со скосом",
    outline: [
      [0, 0],
      [2000, 0],
      [2700, 700],
      [2700, 2400],
      [0, 2400],
    ],
  },
];
const flats: Example[] = [
  {
    name: "Студия",
    outline: rect(0, 0, 6000, 5000),
    partitions: [
      [
        [0, 2000],
        [2000, 2000],
      ],
      [
        [2000, 2000],
        [2000, 0],
      ],
    ],
  },
  {
    name: "Однокомнатная",
    outline: rect(0, 0, 7600, 5400),
    partitions: [
      [
        [3300, 0],
        [3300, 5400],
      ],
      [
        [0, 3200],
        [3300, 3200],
      ],
    ],
  },
  {
    name: "Двухкомнатная",
    outline: rect(0, 0, 9000, 6500),
    partitions: [
      [
        [0, 4200],
        [9000, 4200],
      ],
      [
        [4300, 0],
        [4300, 4200],
      ],
      [
        [2500, 4200],
        [2500, 6500],
      ],
    ],
  },
  {
    name: "Г-образная",
    outline: [
      [0, 0],
      [8500, 0],
      [8500, 4100],
      [5000, 4100],
      [5000, 6900],
      [0, 6900],
    ],
    partitions: [
      [
        [5000, 0],
        [5000, 4100],
      ],
      [
        [0, 4100],
        [5000, 4100],
      ],
    ],
  },
  {
    name: "С эркером",
    outline: [
      [0, 0],
      [2500, 0],
      [3300, -850],
      [5100, -850],
      [5900, 0],
      [8200, 0],
      [8200, 5500],
      [0, 5500],
    ],
    partitions: [
      [
        [2300, 0],
        [2300, 5500],
      ],
      [
        [0, 2800],
        [2300, 2800],
      ],
    ],
  },
];
function create(example?: Example) {
  const plan = manualPlanning().plan;
  plan.height = null;
  plan.source.hash = crypto.randomUUID();
  plan.openingDefaults = { doorHeight: 2100, windowHeight: 1450, sill: 850 };
  plan.heightMode = "uniform";
  if (!example) return plan;
  const { outline, partitions = [] } = example;
  plan.floor = outline;
  const edges: [Point, Point][] = outline.map((a, i) => [a, outline[(i + 1) % outline.length]]);
  plan.walls = [...edges, ...partitions].map(([a, b], i) => ({
    a,
    b,
    id: "wall_" + crypto.randomUUID(),
    name: "Стена " + (i + 1),
    group: i < edges.length ? "outer" : "inner",
    height: null,
    thickness: i < edges.length ? 150 : 100,
    thicknessConfirmed: true,
    lengthConfirmed: true,
    provenance: "Шаблон",
  }));
  function opening(index: number, kind: "window" | "door", offset: number, width: number) {
    plan.openings.push({
      id: crypto.randomUUID(),
      wallId: plan.walls[index].id,
      kind,
      offset,
      width,
      height: kind === "door" ? 2100 : 1450,
      sill: kind === "door" ? 0 : 850,
      confirmed: true,
    });
  }
  const bottom = outline.length - 2;
  opening(bottom, "door", Math.min(1150, outline[bottom][0] / 2), 800);
  if (partitions.length) {
    const top = outline.length === 8 ? 2 : 0;
    opening(top, "window", [4000, 5450, 2200, 2400, 900][flats.indexOf(example)], 1400);
    if (example === flats[2]) opening(0, "window", 6600, 1400);
    partitions.forEach(([a, b], i) => {
      const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (example === flats[0] && i === 1) return;
      opening(edges.length + i, "door", length - 1000, 800);
      if (example === flats[2] && i === 0) opening(edges.length + i, "door", 3300, 800);
    });
  }
  return plan;
}
function HeightPrompt({ confirm }: { confirm: (value: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    modal.querySelector("input")?.select();
    return () => modal.close();
  }, []);
  return (
    <dialog
      className="pc-height"
      ref={dialog}
      aria-labelledby="pc-height-title"
      onCancel={(e) => e.preventDefault()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          confirm(Number(new FormData(e.currentTarget).get("height")));
        }}
      >
        <label id="pc-height-title" htmlFor="pc-height-input">
          Укажите высоту стен в миллиметрах
        </label>
        <input
          id="pc-height-input"
          type="number"
          name="height"
          inputMode="numeric"
          required
          min={1500}
          max={10000}
          defaultValue={2700}
        />
        <button type="submit">Применить</button>
      </form>
    </dialog>
  );
}
function Gallery({ apply }: { apply: (d: MeasureDoc) => void }) {
  const [flat, toggle] = useState(false);
  return (
    <>
      <details
        className="pc-gallery"
        onClick={(e) => {
          if ((e.target as Element).closest(".pc-presets button:nth-child(n+3)"))
            e.currentTarget.open = false;
        }}
      >
        <summary>Выбрать типовую планировку</summary>
        <div className="pc-presets">
          {["Санузлы", "Квартиры"].map((name, i) => (
            <button key={name} aria-pressed={flat === !!i} onClick={() => toggle(!!i)}>
              {name}
            </button>
          ))}
          {(flat ? flats : baths).map((example) => {
            const b = bounds(example.outline);
            return (
              <button key={example.name} onClick={() => apply(create(example))}>
                <svg
                  viewBox={[b.x - 200, b.y - 200, b.w + 400, b.h + 400].join(" ")}
                  fill="#f8f4ee"
                  stroke="currentColor"
                  strokeWidth={Math.max(b.w, b.h) / 23}
                >
                  <polygon points={example.outline.join(" ")} />
                  {example.partitions?.map(([a, z], i) => (
                    <line key={i} x1={a[0]} y1={a[1]} x2={z[0]} y2={z[1]} />
                  ))}
                </svg>
                {example.name}
              </button>
            );
          })}
        </div>
        <p>Шаблон заменит текущий план. Отменить можно стрелкой ↶.</p>
      </details>
    </>
  );
}
export default function Planner({
  next,
  surfaceEditor,
}: {
  surfaceEditor?: React.ComponentProps<typeof MeasureApp>["surfaceEditor"];
  next: (layout: { plan: MeasureDoc; rooms: Room[]; name: string; storageKey: string }) => void;
}) {
  const editor = useRef<MeasureEditorControl>(null);
  const [source, set] = useState<{ plan: MeasureDoc; key: string; name: string }>();
  const [opened, markOpened] = useState(0);
  const [message, note] = useState("");
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("project");
    const c = new AbortController();
    async function init() {
      let name = "Мой план",
        plan = create();
      if (id) {
        const res = await fetch("/api/projects/" + encodeURIComponent(id) + "/floor-2", { signal: c.signal });
        const result = await res.json();
        if (!res.ok) throw Error(result.error);
        name = result.project.name;
        plan = {
          height: 2700,
          openingDefaults: plan.openingDefaults,
          ...result.document.plan,
          furniture: [],
          floorRegions: [],
          source: plan.source,
        };
      }
      const key = "rd:porcelain:plan:" + (id ? id + ":" + plan.id : "local");
      const stored = localStorage.getItem(key);
      if (stored) plan = JSON.parse(stored);
      if (!id && !plan.walls.length) plan.height = null;
      plan.openingDefaults ??= { doorHeight: 2100, windowHeight: 1450, sill: 850 };
      if (!c.signal.aborted) set({ plan, key, name });
    }
    init().catch((err) => {
      if (!c.signal.aborted) note(err.message);
    });
    return () => c.abort();
  }, []);
  if (!source) return <div className="pc-loading">{message || "Открываем план…"}</div>;
  function clearSheet() {
    if (!source) return;
    const blank = create();
    try {
      localStorage.setItem(source.key, JSON.stringify(blank));
      localStorage.removeItem(source.key + ":layout");
      set({ ...source, plan: blank, name:"Мой план" });
      note("");
    } catch {
      note("Не удалось сохранить чистый лист в браузере.");
    }
  }
  function openLayout(saved: NamedLayout) {
    if (!source) return;
    const plan = {...saved.plan, name:saved.name};
    const layoutKey = source.key + ":layout";
    const previous = localStorage.getItem(layoutKey);
    localStorage.setItem(layoutKey, JSON.stringify(saved.layout));
    try { localStorage.setItem(source.key, JSON.stringify(plan)); }
    catch (error) {
      if (previous === null) localStorage.removeItem(layoutKey); else localStorage.setItem(layoutKey, previous);
      throw error;
    }
    set({...source,plan,name:saved.name});
    markOpened(n=>n+1);
    note("");
  }
  async function proceed() {
    try {
      await editor.current!.flush();
      const doc = editor.current!.getDocument()!;
      if (
        doc.openings.some(
          (o) =>
            !o.toCeiling &&
            (!o.height ||
              (o.kind === "window" && o.sill == null) ||
              o.height + (o.sill ?? 0) >
                (doc.walls.find((w) => w.id === o.wallId)?.height ?? doc.height ?? 2700)),
        )
      )
        throw Error("Проверьте высоту проёмов и подоконников. Они должны помещаться в стене.");
      const rooms = projectRooms(doc);
      if (!rooms.length) throw Error("Замкните стены помещения, чтобы перейти к раскладке.");
      next({ plan: doc, rooms, name: source!.name, storageKey: source!.key + ":layout" });
    } catch (err) {
      note((err as Error).message);
    }
  }
  return (
    <div className="pc-planner planning-linked-2d">
      <MeasureApp
        key={source.plan.source.hash + ":" + opened}
        onClearSheet={clearSheet}
        savedLayouts={<SavedLayouts openLayout={openLayout} />}
        workspace="planning"
        initialDoc={source.plan}
        projectId=""
        projectName={source.name}
        editorControl={editor}
        onSave={async (d) => {
          localStorage.setItem(source.key, JSON.stringify(d));
          note("");
        }}
        roomHeightPrompt={(confirm) => <HeightPrompt confirm={confirm} />}
        roomTemplates={(apply) => <Gallery apply={apply} />}
        header={<Header />}
        surfaceEditor={surfaceEditor}
        onStartLayout={() => void proceed()}
        workspaceNotice={message ? <button onClick={() => note("")}>{message} ×</button> : null}
      />
    </div>
  );
}
