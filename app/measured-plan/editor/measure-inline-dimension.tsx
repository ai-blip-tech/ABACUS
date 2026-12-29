import { useEffect, useRef } from "react";
import type { Point } from "@/lib/measured-plan/measure-model";

export type InlineDimensionEdit = {
  kind: "wall-axis" | "wall-clear" | "opening-start" | "opening-width" | "opening-end" | "opening-nearest";
  id: string;
  value: number;
  at: Point;
};
export function InlineDimensionEditor({
  edit,
  font,
  onApply,
  onCancel,
}: {
  edit: InlineDimensionEdit;
  font: number;
  onApply: (value: number) => void;
  onCancel: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  if (edit.kind === "wall-axis") {
    const scale = font / 10;
    return (
      <foreignObject
        x={0}
        y={0}
        width={116}
        height={38}
        transform={`translate(${edit.at[0]} ${edit.at[1]}) scale(${scale}) translate(-58 -19)`}
        data-inline-dimension-editor
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <form
          className="pc-length"
          onSubmit={(e) => {
            e.preventDefault();
            onApply(input.current!.valueAsNumber);
          }}
        >
          <input
            ref={input}
            aria-label="Длина стены, мм"
            type="number"
            inputMode="numeric"
            min={100}
            max={50000}
            step={1}
            required
            defaultValue={Math.round(edit.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                onCancel();
              }
            }}
          />
          <span>мм</span>
        </form>
      </foreignObject>
    );
  }
  const width = Math.max(font * 7, 620),
    height = Math.max(font * 2.8, 230);
  return (
    <foreignObject
      x={edit.at[0] - width / 2}
      y={edit.at[1] - height / 2}
      width={width}
      height={height}
      data-inline-dimension-editor
    >
      <form
        className="inline-dimension-form"
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(new FormData(event.currentTarget).get("value"));
          if (Number.isFinite(value)) onApply(value);
        }}
      >
        <input
          ref={input}
          name="value"
          type="number"
          min="0"
          max="50000"
          step="1"
          defaultValue={Math.round(edit.value)}
          aria-label="Новое значение размера, мм"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              onCancel();
            }
          }}
        />
        <span>мм</span>
      </form>
    </foreignObject>
  );
}
