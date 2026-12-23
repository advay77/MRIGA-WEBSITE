"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MIRA_MOMENTS, MIRA_VIEWS } from "@/lib/mira";

type Photo = { readonly src: string; readonly alt: string };

// Explore: every MIRA rider photo in a masonry grid.
export function MiraMoments() {
  return (
    <PhotoGallery
      photos={MIRA_MOMENTS}
      id="moments-title"
      kicker="MIRA moments"
      title="MIRA, out in the world."
      sub="Barbie Blush, Honey Peach and Caramel Mocha, ridden by real people. Tap a photo to see it full size."
    />
  );
}

// MIRA page: studio views and details above the specifications.
export function MiraViews() {
  return (
    <PhotoGallery
      photos={MIRA_VIEWS}
      id="views-title"
      kicker="Every angle"
      title="MIRA, up close."
      sub="Front, side and the little details: the ring-lit headlamp, the flower badges and the MRIGA × Garow decals. Tap a photo to see it full size."
    />
  );
}

// A masonry grid of photos. Tapping one opens it full screen
// (native <dialog>: Esc closes, focus stays inside), with arrows, arrow keys and swipe.
export function PhotoGallery({ photos, id, kicker, title, sub, variant }: { photos: readonly Photo[]; id: string; kicker: string; title: string; sub: string; variant?: "lookbook" }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const touchX = useRef<number | null>(null);
  const count = photos.length;

  const show = (index: number) => {
    setOpen(index);
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();
  const step = useCallback((by: number) => setOpen((current) => (current === null ? current : (current + by + count) % count)), [count]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  const photo = open === null ? null : photos[open];

  return (
    <section className={variant ? `moments ${variant}` : "moments"} aria-labelledby={id}>
      <div className="moments-head">
        <div className="kicker">{kicker}</div>
        <h2 className="h2" id={id}>{title}</h2>
        <p className="sub">{sub}</p>
      </div>
      <div className="moments-grid">
        {photos.map((item, index) => (
          <button key={item.src} type="button" className="moment" data-reveal={variant ? "" : undefined} style={variant ? { ["--i" as string]: index % 3 } : undefined} onClick={() => show(index)} aria-label={`Open photo ${index + 1} of ${count}: ${item.alt}`}>
            <img src={item.src} alt={item.alt} loading={index < 3 ? "eager" : "lazy"} decoding="async" />
          </button>
        ))}
      </div>

      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={`${kicker} photo`}
        onClose={() => setOpen(null)}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        onTouchStart={(event) => { touchX.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={(event) => {
          const start = touchX.current;
          const end = event.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start === null || end === undefined || Math.abs(end - start) < 40) return;
          step(end < start ? 1 : -1);
        }}
      >
        {photo ? (
          <figure>
            <img src={photo.src} alt={photo.alt} />
            <figcaption><span>{(open ?? 0) + 1} / {count}</span>{photo.alt}</figcaption>
          </figure>
        ) : null}
        <button type="button" className="lb-btn lb-close" onClick={close} aria-label="Close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <button type="button" className="lb-btn lb-prev" onClick={() => step(-1)} aria-label="Previous photo">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <button type="button" className="lb-btn lb-next" onClick={() => step(1)} aria-label="Next photo">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </dialog>
    </section>
  );
}

// Home: the MIRA card slowly cross-fades through the first few rider photos.
// Holds still on the first photo for people who prefer reduced motion.
export function MiraGlimpse({ count = 4, label }: { count?: number; label: string }) {
  const photos = MIRA_MOMENTS.slice(0, count);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % photos.length), 3800);
    return () => window.clearInterval(timer);
  }, [photos.length]);

  return (
    <>
      {photos.map((item, i) => (
        <img key={item.src} className={i === index ? "glimpse on" : "glimpse"} src={item.src} alt={i === index ? item.alt : ""} aria-hidden={i === index ? undefined : true} loading={i === 0 ? "eager" : "lazy"} decoding="async" />
      ))}
      <span className="ptag">{label}</span>
    </>
  );
}
