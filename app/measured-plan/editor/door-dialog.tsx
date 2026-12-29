import { useEffect, useRef, useState } from "react";
import { length, type Opening, type MeasureDoc } from "@/lib/measured-plan/measure-model";
import { doorSymbol, openingMissing } from "@/lib/measured-plan/measure-editing";
import { clearWallDimension } from "@/lib/measured-plan/measure-clear-wall";

export type DoorDraft = { doc: MeasureDoc; opening: Opening };
export function DoorDialog({
  draft,
  onApply,
  onCancel,
}: {
  draft: DoorDraft;
  onApply: (plan: MeasureDoc) => void;
  onCancel: () => void;
}) {
  const { doc, opening } = draft;
  const wall = doc.walls.find((w) => w.id === opening.wallId)!;
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = modal.current!;
    const position = () => {
      const board = el.closest(".measurement-app")?.querySelector(".measure-board")?.getBoundingClientRect();
      if (board && window.innerWidth > 820) {
        const dx = board.left + board.width / 2 - window.innerWidth / 2;
        el.style.transform =
          "translateX(" + Math.max((el.offsetWidth - window.innerWidth) / 2 + 12, dx) + "px)";
      } else el.style.transform = "";
    };
    el.showModal();
    position();
    el.querySelector("input")?.select();
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("resize", position);
      el.close();
    };
  }, []);
  const dx = wall.b[0] - wall.a[0],
    dy = wall.b[1] - wall.a[1];
  const vertical = Math.abs(dy) > Math.abs(dx);
  const reversed = (vertical ? dy : dx) < 0;
  const span = length(wall),
    clear = clearWallDimension(doc, wall.id);
  const start = clear && !clear.missingThickness ? clear.startTrim : 0;
  const end = span - (clear && !clear.missingThickness ? clear.endTrim : 0);
  const full = end - start;
  const [kind, setKind] = useState(opening.kind);
  const [width, setWidth] = useState(String(opening.width));
  const [height, setHeight] = useState(String(opening.height ?? 2100));
  const [hinges, setHinges] = useState(opening.hingesSide ?? "left");
  const [swing, setSwing] = useState(opening.swingDirection ?? "inward");
  const [ceiling, setCeiling] = useState(!!opening.toCeiling);
  const w = Number(width);
  const door = kind === "door";
  const limit = wall.height ?? doc.height ?? 2700;
  const edited: Opening = {
    ...opening,
    kind,
    width: w,
    height: !door && ceiling ? limit : Number(height),
    sill: 0,
    toCeiling: !door && ceiling,
    offset: Math.max(start + w / 2, Math.min(opening.offset, end - w / 2)),
    hingesSide: door ? hinges : undefined,
    swingDirection: door ? swing : undefined,
    confirmed: true,
  };
  const errors = openingMissing(doc, edited);
  const issue = w > full + 0.1 ? "Проём выходит за границы стены. Уменьшите ширину." : errors[0];
  const symbol = doorSymbol(wall, edited);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const firstHinge = reversed ? "right" : "left";
  const firstSwing = (vertical ? dy > 0 : dx < 0) ? "inward" : "outward";
  const labels = vertical ? ["Сверху", "Снизу"] : ["Слева", "Справа"];
  function pair(title: string, items: string[], active: boolean, choose: (first: boolean) => void) {
    return (
      <fieldset>
        <legend>{title}</legend>
        <div>
          {items.map((item, i) => (
            <button
              key={item}
              type="button"
              aria-pressed={active === (i === 0)}
              onClick={() => choose(i === 0)}
            >
              {item}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <dialog
      ref={modal}
      className="pc-door"
      aria-labelledby="pc-door-title"
      onCancel={onCancel}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!issue)
            onApply({
              ...doc,
              geometryReviewed: false,
              openings: doc.openings.map((o) => (o.id === edited.id ? edited : o)),
            });
        }}
      >
        <h2 id="pc-door-title">Дверной проём</h2>
        {pair("Тип проёма", ["Дверь с полотном", "Без двери"], door, (yes) =>
          setKind(yes ? "door" : "opening"),
        )}
        <svg viewBox="0 0 360 106" role="img" aria-label="Положение проёма на плане">
          {(() => {
            const scale = Math.min(300 / (Math.abs(dx) + w), 92 / (Math.abs(dy) + w));
            const leaf = door ? symbol.leaf : wall.a;
            const x =
              180 -
              (scale * (Math.min(wall.a[0], wall.b[0], leaf[0]) + Math.max(wall.a[0], wall.b[0], leaf[0]))) /
                2;
            const y =
              53 -
              (scale * (Math.min(wall.a[1], wall.b[1], leaf[1]) + Math.max(wall.a[1], wall.b[1], leaf[1]))) /
                2;
            return (
              <g transform={`translate(${x} ${y}) scale(${scale})`}>
                <g
                  transform={`translate(${wall.a.join(" ")}) rotate(${angle})`}
                  stroke="#30251f"
                  strokeWidth="6"
                >
                  <line x1={start} x2={edited.offset - w / 2} vectorEffect="non-scaling-stroke" />
                  <line x1={edited.offset + w / 2} x2={end} vectorEffect="non-scaling-stroke" />
                  <line
                    x1={edited.offset - w / 2}
                    x2={edited.offset + w / 2}
                    stroke="#28583e"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
                {door && (
                  <g stroke="#28583e" fill="none">
                    <path d={symbol.path} vectorEffect="non-scaling-stroke" />
                    <line
                      x1={symbol.hinge[0]}
                      y1={symbol.hinge[1]}
                      x2={symbol.leaf[0]}
                      y2={symbol.leaf[1]}
                      strokeWidth={3}
                      vectorEffect="non-scaling-stroke"
                    />
                    <circle cx={symbol.hinge[0]} cy={symbol.hinge[1]} r={3 / scale} fill="#28583e" />
                  </g>
                )}
              </g>
            );
          })()}
        </svg>
        <div className="pc-door-pair">
          <label>
            Ширина проёма, мм
            <input
              type="number"
              required
              min={door ? 101 : 100}
              max={Math.ceil(full)}
              value={width}
              onChange={(e) => setWidth(e.target.value)}
            />
          </label>
          <label>
            Высота проёма, мм
            <input
              type="number"
              required
              min={100}
              max={limit}
              disabled={!door && ceiling}
              value={!door && ceiling ? limit : height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </label>
        </div>
        {!door && (
          <label>
            <input type="checkbox" checked={ceiling} onChange={(e) => setCeiling(e.target.checked)} /> До
            потолка
          </label>
        )}
        {door && (
          <div className="pc-door-pair">
            {pair("Петли", labels, hinges === firstHinge, (yes) =>
              setHinges(yes !== reversed ? "left" : "right"),
            )}
            {pair(
              "Открывание на плане",
              vertical ? ["Влево", "Вправо"] : ["Вверх", "Вниз"],
              swing === firstSwing,
              (yes) => setSwing(yes === (firstSwing === "inward") ? "inward" : "outward"),
            )}
          </div>
        )}
        {issue && <p role="alert">{issue}</p>}
        <div className="pc-door-pair">
          <button type="button" onClick={onCancel}>
            Отмена
          </button>
          <button type="submit" disabled={!!issue}>
            Применить
          </button>
        </div>
      </form>
    </dialog>
  );
}
