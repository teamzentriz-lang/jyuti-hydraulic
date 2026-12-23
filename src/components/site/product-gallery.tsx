"use client";

import { useRef, useState } from "react";

export type ProductGalleryImage = {
  id: string;
  src: string;
  alt: string;
};

export function ProductGallery({ images }: { images: ProductGalleryImage[] }) {
  const [active, setActive] = useState(0);
  const viewer = useRef<HTMLDialogElement>(null);
  const current = images[active] ?? images[0];
  if (!current) return null;

  return (
    <div
      className={`product-gallery ${images.length === 1 ? "product-gallery--single" : ""}`}
    >
      {images.length > 1 ? (
        <div className="product-gallery__thumbs" aria-label="Product images">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              className={index === active ? "is-active" : ""}
              aria-label={`View image ${index + 1}: ${image.alt}`}
              aria-pressed={index === active}
              onClick={() => setActive(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.src} alt={image.alt} />
            </button>
          ))}
        </div>
      ) : null}
      <button type="button" className="product-gallery__stage" aria-label={"Enlarge " + current.alt}
        onClick={() => viewer.current?.showModal()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={current.src} alt={current.alt} />
        <span className="photo-expand" aria-hidden="true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>
          </svg>
        </span>
      </button>
      <dialog ref={viewer} className="photo-viewer" aria-label={current.alt}
        onClick={event => { if (event.target === viewer.current) viewer.current.close(); }}>
        <button type="button" onClick={() => viewer.current?.close()} aria-label="Close image">×</button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={current.src} alt={current.alt} />
      </dialog>
    </div>
  );
}
