export type LayoutHistory = {canUndo: boolean; canRedo: boolean};
export type HistoryDirection = "undo" | "redo";

export function LayoutHistoryButtons({canUndo, canRedo, onChange}: LayoutHistory & {
  onChange: (direction: HistoryDirection) => void;
}) {
  return <>
    <button type="button" disabled={!canUndo} title="Отменить раскладку" aria-label="Отменить раскладку" onClick={() => onChange("undo")}>↶</button>
    <button type="button" disabled={!canRedo} title="Повторить раскладку" aria-label="Повторить раскладку" onClick={() => onChange("redo")}>↷</button>
  </>;
}
