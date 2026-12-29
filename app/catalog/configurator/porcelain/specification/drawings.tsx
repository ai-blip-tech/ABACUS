import { inside } from "@/lib/wall-decoration/surfaces";
import { type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { FloorPrintDrawing } from "@/app/floor-layout/print/drawing";
import { Floor2Pattern } from "@/app/planning-floor-2/floor-pattern";
import { floorRegionPath } from "@/lib/measured-plan/measure-floor-finishes";
import { bounds, planFor, type Surface } from "../surfaces";
import type { Project } from "./report";

function Finish({ s }: { s: Surface }) {
  const plan = planFor(s);
  const path = floorRegionPath([[s.outline, ...s.holes]]);
  return (
    <g>
      <path d={path} fill="#eeeae4" fillRule="evenodd" />
      {s.regions
        .filter((r) => r.tile)
        .map((r) => (
          <Floor2Pattern key={r.id} plan={plan} region={{ ...r, holes: s.holes }} />
        ))}
      <path d={path} fill="none" stroke="#363830" strokeWidth={4} />
    </g>
  );
}
export function Floor({ project, wallIds }: { project: Project; wallIds: Set<string> }) {
  return (
    <FloorPrintDrawing
      plan={project.plan}
      ids={[]}
      covering={
        <>
          {project.rooms.map((room) => (
            <g key={room.surfaces[0].id}>
              <Finish s={room.surfaces[0]} />
              {room.surfaces.slice(1).map((wall, i) => {
                if (!wall.edge || !wallIds.has(wall.id)) return null;
                const [a, b] = wall.edge,
                  dx = b[0] - a[0],
                  dy = b[1] - a[1],
                  len = Math.hypot(dx, dy);
                const box = bounds(room.surfaces[0].outline);
                const radius = Math.min(len / 5, Math.max(box.w, box.h) / 27);
                if (!radius) return null;
                const x = (a[0] + b[0]) / 2,
                  y = (a[1] + b[1]) / 2;
                const side = inside([x - dy / len, y + dx / len], room.surfaces[0].outline) ? 1 : -1;
                return (
                  <g
                    key={wall.id}
                    transform={`translate(${x - (side * dy * radius * 1.6) / len} ${y + (side * dx * radius * 1.6) / len})`}
                  >
                    <circle r={radius} fill="#28583e" />
                    <text
                      fill="white"
                      textAnchor="middle"
                      fontFamily="Arial"
                      fontSize={radius * 1.23}
                      y={radius * 0.42}
                    >
                      {i + 1}
                    </text>
                  </g>
                );
              })}
            </g>
          ))}
        </>
      }
    />
  );
}
export function Elevation({ surface: s }: { surface: Surface }) {
  const { w, h } = bounds(s.outline),
    font = Math.max(w, h) / 38,
    pad = font * 3;
  return (
    <svg
      viewBox={[-pad, -pad, w + 2 * pad, h + 2 * pad].join(" ")}
      fontSize={font}
      fontFamily="Arial"
      textAnchor="middle"
      fill="#20271f"
    >
      <Finish s={s} />
      <text x={w / 2} y={-font}>
        {Math.round(w)} мм
      </text>
      <text transform={`translate(${-font} ${h / 2}) rotate(-90)`}>{Math.round(h)} мм</text>
      {s.holes.map((hole, i) => {
        const b = bounds(hole);
        return (
          <text key={i} x={b.x + b.w / 2} y={b.y + b.h / 2} fontSize={Math.min(font, b.w / 7)}>
            {Math.round(b.w)} × {Math.round(b.h)}
          </text>
        );
      })}
    </svg>
  );
}

export async function renderDrawing(node: ReactNode, picture: (url: string) => Promise<string>) {
  const div = document.createElement("div"),
    root = createRoot(div);
  try {
    flushSync(() => root.render(node));
    const svg = div.querySelector("svg")!;
    const vb = svg.viewBox.baseVal;
    const factor = Math.min(2600 / vb.width, 1800 / vb.height);
    const width = Math.ceil(vb.width * factor),
      height = Math.ceil(vb.height * factor);
    svg.removeAttribute("style");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    await Promise.all(
      [...svg.querySelectorAll("image")].map(async (img) => {
        const src = img.getAttribute("href");
        if (src) img.setAttribute("href", await picture(src));
      }),
    );
    const source = new XMLSerializer().serializeToString(svg);
    const blob = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const img = new Image();
      img.src = blob;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0);
      return { data: canvas.toDataURL("image/png"), width, height };
    } finally {
      URL.revokeObjectURL(blob);
    }
  } finally {
    root.unmount();
  }
}
