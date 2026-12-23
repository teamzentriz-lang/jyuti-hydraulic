"use client";

import { ChevronLeft, ChevronRight, Minus, Plus, X, ZoomIn } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CertificatePage } from "@/lib/cms/certificates";

export function CertificateBoard({ items }: { items: CertificatePage[][] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className="certificate-grid">
        {items.map((pages, index) => {
          const cover = pages[0];
          return (
            <li key={cover.id} className="credential-card cert-item"
              style={{ animationDelay: `${(index % 8) * 80}ms` }}>
              <button type="button" className="cert-item__open" aria-haspopup="dialog"
                onClick={() => setOpen(index)}>
                <span className="credential-card__frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cover.src} alt="" />
                  <span className="cert-item__index"><ZoomIn size={18} aria-hidden /></span>
                </span>
                <span className="credential-card__body">
                  <span>{pages.length > 1 ? `${pages.length} pages` : "View certificate"}</span>
                  <h3>{cover.title}</h3>
                  {cover.caption && <p>{cover.caption}</p>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {open !== null && (
        <CertificateViewer items={items} initial={open} close={() => setOpen(null)} />
      )}
    </>
  );
}

function CertificateViewer({ items, initial, close }: {
  items: CertificatePage[][];
  initial: number;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [documentIndex, setDocumentIndex] = useState(initial);
  const [pageIndex, setPageIndex] = useState(0);
  const pages = items[documentIndex];
  const page = pages[pageIndex];

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  function changeDocument(direction: number) {
    setDocumentIndex((documentIndex + direction + items.length) % items.length);
    setPageIndex(0);
  }

  return (
    <dialog ref={dialog} className="certificate-viewer" aria-labelledby="certificate-title"
      onCancel={close}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        if (pages.length === 1) changeDocument(direction);
        else setPageIndex(Math.max(0, Math.min(pages.length - 1, pageIndex + direction)));
      }}>
      <div className="certificate-viewer__header">
        {items.length > 1 && (
          <button type="button" aria-label="Previous certificate" onClick={() => changeDocument(-1)}><ChevronLeft /></button>
        )}
        <strong id="certificate-title" aria-live="polite">{pages[0].title}</strong>
        {items.length > 1 && (
          <button type="button" aria-label="Next certificate" onClick={() => changeDocument(1)}><ChevronRight /></button>
        )}
        <button type="button" aria-label="Close certificate" onClick={close}><X /></button>
      </div>
      <ScanViewer key={page.id} page={page} />
      {pages.length > 1 && (
        <div className="certificate-viewer__pages">
          <button type="button" disabled={!pageIndex} aria-label="Previous page" onClick={() => setPageIndex(pageIndex - 1)}><ChevronLeft /></button>
          <span aria-live="polite">Page {pageIndex + 1} of {pages.length}</span>
          <button type="button" disabled={pageIndex === pages.length - 1} aria-label="Next page" onClick={() => setPageIndex(pageIndex + 1)}><ChevronRight /></button>
        </div>
      )}
    </dialog>
  );
}

function ScanViewer({ page }: { page: CertificatePage }) {
  const frame = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(1);
  const [zoom, updateZoom] = useState(1);
  const center = useRef({ x: 0.5, y: 0.5 });

  function setZoom(next: number) {
    const box = frame.current!;
    center.current = {
      x: (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth,
      y: (box.scrollTop + box.clientHeight / 2) / box.scrollHeight,
    };
    updateZoom(next);
  }

  useLayoutEffect(() => {
    const box = frame.current!;
    box.scrollLeft = center.current.x * box.scrollWidth - box.clientWidth / 2;
    box.scrollTop = center.current.y * box.scrollHeight - box.clientHeight / 2;
  }, [zoom]);

  return (
    <>
      <div ref={frame} className="certificate-viewer__scan" data-zoomed={zoom > 1}
        onPointerDown={event => {
          if (zoom > 1 && event.pointerType === "mouse") event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const box = event.currentTarget;
          if (event.pointerType === "mouse" && box.hasPointerCapture(event.pointerId)) {
            box.scrollBy(-event.movementX, -event.movementY);
          }
        }}
        onDoubleClick={() => setZoom(zoom === 1 ? 2 : 1)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img draggable={false} src={page.src} alt={page.title}
          onLoad={({ currentTarget: img }) => setRatio(img.naturalWidth / img.naturalHeight)}
          style={{ width: `calc(min(100cqw, ${ratio * 100}cqh) * ${zoom})` }} />
      </div>
      <div className="certificate-viewer__zoom">
        <button type="button" aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom(zoom - 0.5)}><Minus /></button>
        <button type="button" aria-label="Reset zoom" title="Fit to screen" onClick={() => setZoom(1)}>{zoom * 100}%</button>
        <button type="button" aria-label="Zoom in" disabled={zoom === 5} onClick={() => setZoom(zoom + 0.5)}><Plus /></button>
      </div>
    </>
  );
}
