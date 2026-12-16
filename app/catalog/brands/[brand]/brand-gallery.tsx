"use client";

import { useState } from "react";
import type { BrandGalleryPhoto } from "@/lib/public-brand-profiles";
import ProductPhotoViewer from "../../product-photo-viewer";
import "./brand-gallery.css";

export default function BrandGallery({ photos, brand, presentation }: {
  photos: BrandGalleryPhoto[];
  brand: string;
  presentation?: "editorial" | "archive";
}) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <>
      <div className={presentation ? `brand-editorial-grid brand-editorial-grid--${presentation}` : "brand-editorial-grid"}>
        {photos.map((photo, index) => (
          <figure key={photo.src}>
            <button type="button" aria-haspopup="dialog" aria-label={`Увеличить фото: ${photo.alt}`} onClick={() => setActive(index)}>
              <img src={photo.src} alt={photo.alt} loading="lazy" />
            </button>
            <figcaption>
              <h3>{photo.title}</h3>
              {photo.caption && <p>{photo.caption}</p>}
            </figcaption>
          </figure>
        ))}
      </div>
      {active !== null && <ProductPhotoViewer label={`Фотографии фабрики ${brand}`} photos={photos.map(photo => photo.src)} active={active}
        move={direction => setActive(index => index === null ? null : (index + direction + photos.length) % photos.length)}
        onClose={() => setActive(null)} />}
    </>
  );
}
