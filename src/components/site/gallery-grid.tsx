"use client";

import { useEffect, useState } from "react";

export type GalleryCard = {
  id: string;
  title: string;
  caption: string | null;
  src: string;
};

function labelFor(item: GalleryCard) {
  if (!item.title || /^gallery$/i.test(item.title)) return "Manufacturing";
  return item.title;
}

export function GalleryGrid({ items }: { items: GalleryCard[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const current = open === null ? null : items[open];

  useEffect(() => {
    setZoom(1);
  }, [open]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight") setOpen((index) => (index === null ? index : (index + 1) % items.length));
      if (event.key === "ArrowLeft") {
        setOpen((index) => (index === null ? index : (index - 1 + items.length) % items.length));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items.length, open]);

  return (
    <>
      <ul className="gallery-photo-grid">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="gallery-item"
            style={{ animationDelay: `${(index % 8) * 70}ms` }}
          >
            <button
              type="button"
              className="gallery-item__open"
              onClick={() => setOpen(index)}
            >
              <span className="gallery-item__media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.src} alt={labelFor(item)} loading={index < 3 ? "eager" : "lazy"} />
              </span>
              <span className="gallery-item__caption">
                <h3>{labelFor(item)}</h3>
                {item.caption && item.caption !== item.title ? <p>{item.caption}</p> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {current?.src ? (
        <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label={labelFor(current)}>
          <button type="button" className="gallery-lightbox__backdrop" aria-label="Close gallery" onClick={() => setOpen(null)} />
          <figure className="gallery-lightbox__frame">
            <div
              className="gallery-lightbox__image-wrap"
              onWheel={(event) => {
                event.preventDefault();
                setZoom((value) => Math.min(3, Math.max(1, value + (event.deltaY < 0 ? 0.15 : -0.15))));
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.src} alt={labelFor(current)} style={{ transform: `scale(${zoom})` }} />
            </div>
            <figcaption>
              <strong>{labelFor(current)}</strong>
              {current.caption && current.caption !== current.title ? <span>{current.caption}</span> : null}
            </figcaption>
          </figure>
          <button type="button" className="gallery-lightbox__close" onClick={() => setOpen(null)} aria-label="Close">
            ×
          </button>
          <div className="gallery-lightbox__zoom" aria-label="Image zoom controls">
            <button type="button" onClick={() => setZoom((value) => Math.max(1, value - 0.25))} disabled={zoom <= 1} aria-label="Zoom out">−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((value) => Math.min(3, value + 0.25))} disabled={zoom >= 3} aria-label="Zoom in">+</button>
            <button type="button" onClick={() => setZoom(1)} disabled={zoom === 1}>Reset</button>
          </div>
          {items.length > 1 ? (
            <>
              <button
                type="button"
                className="gallery-lightbox__nav gallery-lightbox__nav--prev"
                aria-label="Previous image"
                onClick={() => setOpen((index) => (index === null ? index : (index - 1 + items.length) % items.length))}
              >
                ‹
              </button>
              <button
                type="button"
                className="gallery-lightbox__nav gallery-lightbox__nav--next"
                aria-label="Next image"
                onClick={() => setOpen((index) => (index === null ? index : (index + 1) % items.length))}
              >
                ›
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
