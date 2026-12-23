"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PhotoGallery } from "@/components/mira-moments";
import { Reveal } from "@/components/reveal";
import { useModels } from "@/components/site-content";
import { MIRA_COLOUR_LINE, MIRA_MOMENTS } from "@/lib/mira";
import { RIVA_COLOUR_LINE } from "@/lib/riva";
import { VIRA_COLOUR_LINE } from "@/lib/vira";
import { MEDIA_SLOTS } from "@/lib/site-copy";
import type { ModelId } from "@/lib/specs";

const LINES: Record<ModelId, string> = { mira: MIRA_COLOUR_LINE, riva: RIVA_COLOUR_LINE, vira: VIRA_COLOUR_LINE };

// Explore → a model: a photo-only page. MIRA shows its riders; RIVA and VIRA their photos.
// A deck of photos turns over at the top, the gallery wipes in as it scrolls, and a ribbon
// of photos drifts past at the end. No specifications or accessories here on purpose.
export function Lookbook({ model }: { model: ModelId }) {
  const { specs, photos } = useModels();
  const spec = specs[model];
  const name = spec.name;
  const list =
    model === "mira"
      ? MIRA_MOMENTS
      : photos[model].map((id) => {
          const label = MEDIA_SLOTS.find((slot) => slot.id === id)?.label.split(" · ")[0] ?? "";
          return { src: `/media/${id}`, alt: label ? `${name} in ${label}` : name };
        });
  const deck = list.slice(0, Math.min(5, list.length));
  const [top, setTop] = useState(0);

  useEffect(() => {
    if (deck.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTop((current) => (current + 1) % deck.length), 3600);
    return () => window.clearInterval(timer);
  }, [deck.length]);

  const people = model === "mira";
  return (
    <main className="page lookbook-page">
      <Reveal />
      <section className="lb-hero">
        <div className="wrap lb-hero-grid">
          <div className="lb-copy">
            <Link href="/collection" className="lb-back">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
              Explore
            </Link>
            <span className="eyebrow fade-up"><span className="dot"></span>{name} · Lookbook</span>
            <h1 className="h1 mixed">
              <span className="ln"><span>{name},</span></span>
              <span className="ln"><span>{people ? "out in the world." : "every angle."}</span></span>
            </h1>
            <p className="lead fade-up d2">
              {people
                ? `Real riders, real streets. ${MIRA_COLOUR_LINE[0].toUpperCase() + MIRA_COLOUR_LINE.slice(1)}, as they look in the sun.`
                : `${LINES[model][0].toUpperCase() + LINES[model].slice(1)}, up close.`}
            </p>
            <div className="lb-acts fade-up d3">
              <a href="#book" className="btn btn-p">Book a test ride</a>
              <a href="#lb-gallery" className="btn btn-l">See all {list.length} photos</a>
            </div>
          </div>
          {deck.length > 0 ? (
            <div className="lb-deck" aria-roledescription="slideshow" aria-label={`${name} photos`}>
              {deck.map((item, index) => {
                const place = (index - top + deck.length) % deck.length;
                return (
                  // eslint-disable-next-line @next/next/no-img-element -- dynamic /media route
                  <img
                    key={item.src}
                    src={item.src}
                    alt={place === 0 ? item.alt : ""}
                    aria-hidden={place === 0 ? undefined : true}
                    className="lb-card"
                    data-place={place}
                    decoding="async"
                    loading={index < 2 ? "eager" : "lazy"}
                  />
                );
              })}
              <div className="lb-dots">
                {deck.map((item, index) => (
                  <button key={item.src} type="button" className={index === top ? "on" : undefined} onClick={() => setTop(index)} aria-label={`Show photo ${index + 1}`} aria-pressed={index === top} />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {list.length > 0 ? (
        <div className="wrap" id="lb-gallery">
          <PhotoGallery
            photos={list}
            id="lb-title"
            variant="lookbook"
            kicker={people ? "MIRA moments" : `${name} gallery`}
            title={people ? "Every ride, a little story." : `${name}, in every colour.`}
            sub="Tap a photo to see it full size. Use the arrows or swipe for the next one."
          />
        </div>
      ) : null}

      {list.length > 2 ? (
        <section className="lb-ribbon" aria-hidden="true">
          <div className="lb-track">
            {[...list, ...list].map((item, index) => (
              // eslint-disable-next-line @next/next/no-img-element -- dynamic /media route
              <img key={`${item.src}-${index}`} src={item.src} alt="" loading="lazy" decoding="async" />
            ))}
          </div>
        </section>
      ) : null}

      <section className="sec">
        <div className="wrap">
          <div className="lb-cta" data-reveal>
            <div>
              <h2 className="h2">Ride {name} yourself.</h2>
              <p>Come to the Rohini showroom, or book a test ride and we&apos;ll call you back.</p>
            </div>
            <div className="lb-acts">
              <a href="#book" className="btn btn-p">Book a test ride</a>
              <Link href="/collection" className="btn btn-g">Back to Explore</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
