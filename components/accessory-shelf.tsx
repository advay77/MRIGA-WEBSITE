"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useSiteContent } from "@/components/site-content";
import { ACCESSORY_CATEGORIES, type AccessoryItem } from "@/lib/accessories";
import { whatsappLink } from "@/lib/whatsapp";

// The accessory cards with type chips, used on each model page and on the Accessories page.
// firstView: how many cards show before "Show all" (null shows every card).
export function AccessoryShelf({
  items,
  title,
  firstView,
  ask,
  askAll,
  pageLink = true,
  headingId = "acc-title",
}: {
  items: AccessoryItem[];
  title: string | null;
  firstView: number | null;
  ask: (name: string) => string;
  askAll: string;
  pageLink?: boolean;
  headingId?: string;
}) {
  const content = useSiteContent();
  const [category, setCategory] = useState("all");
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  const categories = ACCESSORY_CATEGORIES.filter((entry) => items.some((item) => item.category === entry.id));
  const shown = category === "all" ? items : items.filter((item) => item.category === category);
  const visible = open || firstView === null ? shown : shown.slice(0, firstView);
  const all = whatsappLink(content.whatsapp, askAll);
  const pick = (id: string) => {
    setCategory(id);
    setOpen(false);
  };
  return (
    <section className="sec acc-sec" aria-labelledby={title ? headingId : undefined} aria-label={title ? undefined : "Accessories"}>
      <div className="wrap">
        {title ? (
          <div className="acc-head" data-reveal>
            <div>
              <div className="kicker">Accessories</div>
              <h2 className="h2" id={headingId}>{title}</h2>
              <p className="sub">Bags, keychains and little extras to ride with. Order from the showroom on WhatsApp.</p>
            </div>
            <div className="acc-head-cta">
              {pageLink ? <Link className="btn btn-g" href="/accessories">See all accessories</Link> : null}
              {all ? <a className="ulink" href={all} target="_blank" rel="noopener">Ask on WhatsApp</a> : null}
            </div>
          </div>
        ) : null}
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
          {visible.map((item) => (
            <AccessoryCard key={item.id} item={item} href={whatsappLink(content.whatsapp, item.inStock ? ask(item.name) : `Hi MRIGA, please tell me when the ${item.name} is back in stock.`)} />
          ))}
        </ul>
        {firstView !== null && shown.length > firstView ? (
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

// Counts a WhatsApp enquiry for the admin (Accessories → enquiries). Never blocks the link.
function countEnquiry(id: string) {
  try {
    void fetch("/api/views", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "ask", path: id }), keepalive: true }).catch(() => undefined);
  } catch {
    // Counting is best effort.
  }
}

function AccessoryCard({ item, href }: { item: AccessoryItem; href: string | null }) {
  return (
    <li className={item.inStock ? "acc-card" : "acc-card sold"}>
      <AccessoryPhotos photos={item.photos} name={item.name} />
      {item.inStock ? null : <span className="acc-sold">Sold out</span>}
      <div className="acc-body">
        <h3>{item.name}</h3>
        {item.note ? <p>{item.note}</p> : null}
        <div className="acc-foot">
          <span className="acc-price">{item.price || "Ask for price"}</span>
          {href ? (
            <a className="acc-ask" href={href} target="_blank" rel="noopener" onClick={() => countEnquiry(item.id)} aria-label={item.inStock ? `Ask about the ${item.name} on WhatsApp` : `Ask on WhatsApp when the ${item.name} is back`}>
              {item.inStock ? "Ask on WhatsApp" : "Ask when it's back"}
            </a>
          ) : null}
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

// Explore page: a short band that leads to the Accessories page.
export function AccessoryBand({ items }: { items: AccessoryItem[] }) {
  if (items.length === 0) return null;
  const types = ACCESSORY_CATEGORIES.filter((entry) => items.some((item) => item.category === entry.id)).map((entry) => entry.label.toLowerCase());
  const listed = types.length > 1 ? `${types.slice(0, -1).join(", ")} and ${types[types.length - 1]}` : types[0] ?? "";
  const sentence = listed.charAt(0).toUpperCase() + listed.slice(1);
  const picks = ACCESSORY_CATEGORIES.map((entry) => items.find((item) => item.category === entry.id)).filter((item): item is AccessoryItem => Boolean(item)).concat(items).filter((item, index, list) => list.indexOf(item) === index).slice(0, 4);
  return (
    <Link href="/accessories" className="acc-band">
      <div className="acc-band-copy">
        <span className="kicker">Accessories</span>
        <b>{items.length} accessories to ride with</b>
        <span>{sentence}. Order from the showroom on WhatsApp.</span>
        <span className="btn btn-p">See all accessories</span>
      </div>
      <div className="acc-band-pics" aria-hidden="true">
        {picks.map((item) => (
          // eslint-disable-next-line @next/next/no-img-element -- built-in files and the dynamic /media route
          <img key={item.id} src={item.photos[0]} alt="" loading="lazy" decoding="async" />
        ))}
      </div>
    </Link>
  );
}
