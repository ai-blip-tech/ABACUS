"use client";

import { useEffect, useRef, type TouchEvent } from "react";

export function usePhotoSwipe(move: (direction: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  return {
    swiped,
    handlers: {
      onPointerDown: () => { swiped.current = false; },
      onTouchStart: (event: TouchEvent) => {
        const touch = event.touches.length === 1 ? event.touches[0] : null;
        start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
      },
      onTouchCancel: () => { start.current = null; },
      onTouchEnd: (event: TouchEvent) => {
        const origin = start.current;
        const touch = event.changedTouches[0];
        start.current = null;
        if (!origin || !touch || event.touches.length) return;
        const dx = touch.clientX - origin.x;
        const dy = touch.clientY - origin.y;
        if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy) * 1.3) return;
        swiped.current = true;
        move(dx < 0 ? 1 : -1);
      },
    },
  };
}

export function ProductPhotoArrows({ move }: { move: (direction: number) => void }) {
  return <>
    <button className="public-photo-arrow previous" type="button" aria-label="Предыдущее фото" onClick={() => move(-1)}>
      <span aria-hidden="true">‹</span>
    </button>
    <button className="public-photo-arrow next" type="button" aria-label="Следующее фото" onClick={() => move(1)}>
      <span aria-hidden="true">›</span>
    </button>
  </>;
}

export default function ProductPhotoViewer({ label, photos, active, move, onClose }: {
  label: string;
  photos: string[];
  active: number;
  move: (direction: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { handlers } = usePhotoSwipe(move);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="public-photo-viewer" aria-label={label}
      onClose={onClose}
      onKeyDown={event => {
        if (photos.length < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        event.preventDefault();
        event.stopPropagation();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}>
      <button type="button" className="public-photo-viewer-close" aria-label="Закрыть просмотр"
        onClick={() => dialog.current?.close()}>×</button>
      <div className="public-photo-viewer-image" {...handlers}>
        <img src={photos[active]} alt={`${label}, фото ${active + 1}`} draggable={false} />
      </div>
      {photos.length > 1 && <>
        <ProductPhotoArrows move={move} />
        <span className="public-photo-count" role="status" aria-label="Текущая фотография">{active + 1} / {photos.length}</span>
      </>}
    </dialog>
  );
}
