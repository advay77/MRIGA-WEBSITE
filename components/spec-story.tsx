"use client";

import { useEffect, useRef, useState } from "react";
import { useModels, useSiteContent } from "@/components/site-content";
import { ACCESSORY_CATEGORIES, type AccessoryItem } from "@/lib/accessories";
import { STORY_PARTS, STORY_VIEWS } from "@/lib/spec-story";
import { WARRANTY, type ModelId } from "@/lib/specs";
import { whatsappLink } from "@/lib/whatsapp";

// Model page, "Specifications": the photo stays in view while the groups scroll past.
// The group in the middle of the screen is the active one, and its numbered spot lights up on
// the scooter. Tapping or hovering a group, or tapping a spot, does the same. When the photo
// on show has no spot for the active group (a front view and the rear motor, say), the view
// that does have one comes in.
export function SpecStory({ model }: { model: ModelId }) {
  const { specs } = useModels();
  const content = useSiteContent();
  const spec = specs[model];
  const star = model === "mira";
  const groups = spec.groups;
  const views = STORY_VIEWS[model];
  const parts = STORY_PARTS[model];
  const [active, setActive] = useState(0);
  // The photo the visitor picked, and the group that was active then.
  const [pick, setPick] = useState({ index: 0, title: "" });
  const cards = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const items = cards.current.filter((item): item is HTMLElement => !!item);
    if (items.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      // On phones the photo sticks to the top half, so the card that counts is the one just below it.
      { rootMargin: window.matchMedia("(max-width: 900px)").matches ? "-68% 0px -27% 0px" : "-45% 0px -45% 0px" },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [groups.length]);

  const current = groups[active] ?? groups[0];
  const title = current?.title ?? "";
  const holder = views.findIndex((item) => item.spots[title]);
  const chosen = Math.min(pick.index, views.length - 1);
  const view = pick.title === title || views[chosen].spots[title] || holder < 0 ? chosen : holder;
  const picture = views[view];
  const part = parts[title];

  return (
    <section className="sec ss-sec" aria-labelledby="ss-title">
      <div className="wrap">
        <div className="ss-head" data-reveal>
          <div className="kicker">Specifications</div>
          <h2 className="h2" id="ss-title">Take a closer look at {spec.name}.</h2>
          <p className="sub">Scroll, or tap a group: the dot on the scooter shows where it lives.</p>
        </div>
        <div className="ss">
          <div className="ss-media">
            <div className="ss-pic">
              {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
              <img className="ss-bg" src={picture.src} alt="" aria-hidden="true" decoding="async" key={`bg-${picture.src}`} />
              <div className="ss-stage" key={picture.src} style={{ ["--ar" as string]: picture.ratio }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
                <img src={picture.src} alt={picture.alt} loading="lazy" decoding="async" />
                {groups.map((group, index) => {
                  const spot = picture.spots[group.title];
                  if (!spot) return null;
                  return (
                    <button
                      key={group.title}
                      type="button"
                      className={index === active ? "spot on" : "spot"}
                      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                      onClick={() => setActive(index)}
                      aria-label={`Show ${group.title}`}
                      aria-pressed={index === active}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
              {current ? (
                <p className="ss-caption" aria-live="polite">
                  <span aria-hidden="true" />
                  <b>{current.title}</b>{part ? ` · ${part}` : ""}
                </p>
              ) : null}
            </div>
            {views.length > 1 ? (
              <div className="ss-colours" aria-label="Photo">
                {views.map((item, index) => (
                  <button key={item.name} type="button" className={index === view ? "swatch-btn on" : "swatch-btn"} aria-pressed={index === view} onClick={() => setPick({ index, title })}>
                    <i style={{ background: item.swatch }} />
                    {item.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="ss-steps">
            {groups.map((group, index) => (
              <article
                key={group.title}
                ref={(node) => { cards.current[index] = node; }}
                data-step={index}
                className={index === active ? "ss-card on" : "ss-card"}
                onMouseEnter={() => setActive(index)}
              >
                <button type="button" className="ss-card-head" onClick={() => setActive(index)} aria-pressed={index === active}>
                  <span className="ss-num">{index + 1}</span>
                  <h3>{group.title}</h3>
                  {parts[group.title] ? <small>{parts[group.title]}</small> : null}
                </button>
                <dl>
                  {group.rows.map(([label, value], row) => (
                    <div key={label} style={{ ["--r" as string]: row }}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
            <div className="ss-price" data-reveal>
              <div>
                {star ? (
                  <>
                    <p className="ss-price-k">Price</p>
                    <p className="ss-price-v">{content.lithiumPrice} <small>LiFePO4 (lithium)</small></p>
                    <p className="ss-price-v">{content.leadPrice} <small>SLA (lead-acid)</small></p>
                  </>
                ) : (
                  <>
                    {spec.status ? <p className="ss-price-k">{spec.status}</p> : null}
                    <p className="ss-price-v">{spec.name}</p>
                  </>
                )}
                <p className="ss-price-w">Warranty covers the {WARRANTY.toLowerCase()}.</p>
              </div>
              <a href="#book" className="btn btn-p">{star ? "Book a test ride" : `Register interest in ${spec.name}`}</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Model page, after the specifications: the accessories the desk lists for this model
// (admin: Accessories). Category chips and a short first view keep a long list tidy.
const ACC_FIRST_VIEW = 8;

export function Accessories({ model }: { model: ModelId }) {
  const { specs, accessories } = useModels();
  const content = useSiteContent();
  const [category, setCategory] = useState("all");
  const [open, setOpen] = useState(false);
  const items = accessories[model];
  const name = specs[model].name;
  if (items.length === 0) return null;
  const categories = ACCESSORY_CATEGORIES.filter((entry) => items.some((item) => item.category === entry.id));
  const shown = category === "all" ? items : items.filter((item) => item.category === category);
  const visible = open ? shown : shown.slice(0, ACC_FIRST_VIEW);
  const all = whatsappLink(content.whatsapp, `Hi MRIGA, I'd like to know about accessories for the ${name}.`);
  const pick = (id: string) => {
    setCategory(id);
    setOpen(false);
  };
  return (
    <section className="sec acc-sec" aria-labelledby="acc-title">
      <div className="wrap">
        <div className="acc-head" data-reveal>
          <div>
            <div className="kicker">Accessories</div>
            <h2 className="h2" id="acc-title">Make your {name} yours.</h2>
            <p className="sub">Bags, keychains and little extras to ride with. Ask the showroom on WhatsApp for price and stock.</p>
          </div>
          {all ? <a className="btn btn-g" href={all} target="_blank" rel="noopener">Ask about all accessories</a> : null}
        </div>
        {categories.length > 1 ? (
          <div className="acc-chips" role="group" aria-label="Show accessories by type">
            <button type="button" aria-pressed={category === "all"} onClick={() => pick("all")}>All <span>{items.length}</span></button>
            {categories.map((entry) => (
              <button key={entry.id} type="button" aria-pressed={category === entry.id} onClick={() => pick(entry.id)}>
                {entry.label} <span>{items.filter((item) => item.category === entry.id).length}</span>
              </button>
            ))}
          </div>
        ) : null}
        <ul className="acc-grid">
          {visible.map((item) => <AccessoryCard key={item.id} item={item} model={name} whatsapp={content.whatsapp} />)}
        </ul>
        {shown.length > ACC_FIRST_VIEW ? (
          <div className="acc-more">
            <button type="button" className="btn btn-g" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
              {open ? "Show fewer" : `Show all ${shown.length}`}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function AccessoryCard({ item, model, whatsapp }: { item: AccessoryItem; model: string; whatsapp: string }) {
  const ask = whatsappLink(whatsapp, `Hi MRIGA, I'd like to know about the ${item.name} for the ${model}.`);
  return (
    <li className="acc-card">
      <AccessoryPhotos photos={item.photos} name={item.name} />
      <div className="acc-body">
        <h3>{item.name}</h3>
        {item.note ? <p>{item.note}</p> : null}
        <div className="acc-foot">
          <span className="acc-price">{item.price || "Ask for price"}</span>
          {ask ? <a className="acc-ask" href={ask} target="_blank" rel="noopener" aria-label={`Ask about the ${item.name} on WhatsApp`}>Ask on WhatsApp</a> : null}
        </div>
      </div>
    </li>
  );
}

// Swipe or tap through an accessory's photos; one photo shows without any controls.
function AccessoryPhotos({ photos, name }: { photos: string[]; name: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const go = (index: number) => {
    const element = track.current;
    if (element) element.scrollTo({ left: index * element.clientWidth, behavior: "smooth" });
  };
  const many = photos.length > 1;
  return (
    <div className="acc-pic">
      <div className="acc-track" ref={track} onScroll={(event) => setAt(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}>
        {photos.map((src, index) => (
          // eslint-disable-next-line @next/next/no-img-element -- built-in files and the dynamic /media route
          <img key={src} src={src} alt={index === 0 ? name : `${name}, photo ${index + 1}`} loading="lazy" decoding="async" draggable={false} />
        ))}
      </div>
      {many ? (
        <>
          <button type="button" className="acc-nav prev" aria-label={`Previous photo of ${name}`} disabled={at === 0} onClick={() => go(at - 1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button type="button" className="acc-nav next" aria-label={`Next photo of ${name}`} disabled={at >= photos.length - 1} onClick={() => go(at + 1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <div className="acc-dots">
            {photos.map((src, index) => (
              <button key={src} type="button" aria-label={`Photo ${index + 1} of ${photos.length}`} aria-current={index === at ? "true" : undefined} onClick={() => go(index)} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
