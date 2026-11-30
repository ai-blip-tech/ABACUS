"use client";

import { useState } from "react";
import ProductPhotoViewer from "./product-photo-viewer";

export default function ProductFactoryPhotos({ name, photos, manufacturer = "FUGA" }: { name: string; photos: string[]; manufacturer?: string }) {
  const [active, setActive] = useState<number | null>(null);

  return <>
    <div className="public-photo-grid">
      {photos.map((photo, index) => (
        <button key={photo} className="public-photo-open" type="button" aria-haspopup="dialog"
          aria-label={`Открыть фото фабрики ${index + 1} на весь экран`} onClick={() => setActive(index)}>
          <img src={photo} alt={`${name} на фото ${manufacturer}, ${index + 1}`} loading="lazy" decoding="async"/>
        </button>
      ))}
    </div>
    {active !== null && <ProductPhotoViewer label={`${name} — фотографии ${manufacturer}`} photos={photos} active={active}
      move={direction => setActive(index => index === null ? null : (index + direction + photos.length) % photos.length)}
      onClose={() => setActive(null)}/>}
  </>;
}
