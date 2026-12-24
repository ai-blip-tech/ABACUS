"use client";

import { useState } from "react";
import ProductPhotoViewer, { ProductPhotoArrows, usePhotoSwipe } from "./product-photo-viewer";

export default function ProductPhotoSlider({ name, photos, interiorPhotos = [] }: {
  name: string;
  photos: string[];
  interiorPhotos?: string[];
}) {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const count = photos.length;
  const isInterior = (photo: string) => interiorPhotos.includes(photo);
  const firstInterior = photos.findIndex(isInterior);
  const firstProduct = photos.findIndex(photo => !isInterior(photo));
  const showingInterior = isInterior(photos[active]);

  function move(direction: number) {
    setActive(index => (index + direction + count) % count);
  }
  const { handlers, swiped } = usePhotoSwipe(move);

  return (
    <>
    <div className="public-product-slider" role="group" aria-label="Фотографии товара"
      onKeyDown={event => {
        if (count < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}>
      {firstInterior >= 0 && <div className="public-photo-categories" role="group" aria-label="Тип фотографии">
        {firstProduct >= 0 ? <>
          <button type="button" aria-pressed={!showingInterior} onClick={() => setActive(firstProduct)}>Фото товара</button>
          <button type="button" aria-pressed={showingInterior} onClick={() => setActive(firstInterior)}>В интерьере</button>
        </> : <span>В интерьере</span>}
      </div>}
      <div className="public-product-primary">
        <button className="public-photo-open" type="button" aria-haspopup="dialog"
          aria-label={`Открыть фото ${active + 1} на весь экран`} {...handlers}
          onClick={event => { if (!swiped.current || event.detail === 0) setExpanded(true); }}>
          <img src={photos[active]} alt={showingInterior ? `${name} в интерьере` : active === 0 ? name : `${name}, фото ${active + 1}`} fetchPriority={active === 0 ? "high" : undefined} draggable={false}/>
        </button>
        {count > 1 && <>
          <ProductPhotoArrows move={move}/>
          <span className="public-photo-count" role="status" aria-label="Текущая фотография">{active + 1} / {count}</span>
        </>}
      </div>
      {count > 1 && <div className="public-photo-thumbnails" role="group" aria-label="Выбор фотографии">
        {photos.map((photo, index) => <button key={photo} type="button" aria-label={`Показать фото ${index + 1}${isInterior(photo) ? " в интерьере" : ""}`}
          aria-pressed={active === index} onClick={() => setActive(index)}>
          <img src={photo} alt="" loading="lazy" decoding="async"/>
        </button>)}
      </div>}
    </div>
    {expanded && <ProductPhotoViewer label={name} photos={photos} active={active} move={move} onClose={() => setExpanded(false)}/>}
    </>
  );
}
