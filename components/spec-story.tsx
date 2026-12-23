"use client";

import { useEffect, useRef, useState } from "react";
import { FitPhoto } from "@/components/fit-photo";
import { useModels, useSiteContent } from "@/components/site-content";
import { ACCESSORY_ICONS } from "@/lib/accessories";
import { MIRA_SPOTS, STORY_STEPS, STORY_VIEWS } from "@/lib/spec-story";
import { WARRANTY, type ModelId } from "@/lib/specs";
import { whatsappLink } from "@/lib/whatsapp";

// Model page, "Specifications": the photo stays in view while the groups scroll past.
// The group in the middle of the screen is the active one: its spot lights up on the scooter
// (MIRA) or its photo comes in (RIVA, VIRA). Tapping or hovering a group does the same.
export function SpecStory({ model }: { model: ModelId }) {
  const { specs, photos } = useModels();
  const content = useSiteContent();
  const spec = specs[model];
  const star = model === "mira";
  const groups = spec.groups;
  const views = STORY_VIEWS[model] ?? null;
  const [active, setActive] = useState(0);
  const [view, setView] = useState(0);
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

  const steps = STORY_STEPS[model];
  const fallbackSrc = `/media/${photos[model][0] ?? model}`;
  const current = groups[active] ?? groups[0];
  const step = current ? steps[current.title] : undefined;
  const picture = views ? views[view] : { src: step?.src ?? fallbackSrc, alt: `${spec.name}${step ? `, ${step.part}` : ""}` };

  return (
    <section className="sec ss-sec" aria-labelledby="ss-title">
      <div className="wrap">
        <div className="ss-head" data-reveal>
          <div className="kicker">Specifications</div>
          <h2 className="h2" id="ss-title">Take a closer look at {spec.name}.</h2>
          <p className="sub">{views ? "Scroll, or tap a group: the dot on the scooter shows where it lives." : "Scroll, or tap a group: the photo shows the part it talks about."}</p>
        </div>
        <div className="ss">
          <div className="ss-media">
            <div className="ss-pic" style={{ background: views ? undefined : "var(--bg2)" }}>
              <div className="ss-photo" key={picture.src}>
                <FitPhoto src={picture.src} alt={picture.alt} />
              </div>
              {views
                ? groups.map((group, index) => {
                    const spot = MIRA_SPOTS[group.title]?.[view];
                    if (!spot) return null;
                    return (
                      <button
                        key={group.title}
                        type="button"
                        className={index === active ? "spot on" : "spot"}
                        style={{ left: spot.x, top: spot.y }}
                        onClick={() => setActive(index)}
                        aria-label={`Show ${group.title}`}
                        aria-pressed={index === active}
                      >
                        {index + 1}
                      </button>
                    );
                  })
                : null}
              {current ? (
                <p className="ss-caption" aria-live="polite">
                  <span aria-hidden="true" />
                  <b>{current.title}</b>{step ? ` · ${step.part}` : ""}
                </p>
              ) : null}
            </div>
            {views ? (
              <div className="ss-colours" aria-label="Colour">
                {views.map((item, index) => (
                  <button key={item.name} type="button" className={index === view ? "swatch-btn on" : "swatch-btn"} aria-pressed={index === view} onClick={() => setView(index)}>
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
                  {steps[group.title] ? <small>{steps[group.title].part}</small> : null}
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
                    <p className="ss-price-k">{spec.status}</p>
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

// Model page, after the specifications: the accessories the desk lists for this model.
export function Accessories({ model }: { model: ModelId }) {
  const { specs, accessories } = useModels();
  const content = useSiteContent();
  const items = accessories[model];
  const name = specs[model].name;
  if (items.length === 0) return null;
  const all = whatsappLink(content.whatsapp, `Hi MRIGA, I'd like to know about accessories for the ${name}.`);
  return (
    <section className="sec acc-sec" aria-labelledby="acc-title">
      <div className="wrap">
        <div className="acc-head" data-reveal>
          <div>
            <div className="kicker">Accessories</div>
            <h2 className="h2" id="acc-title">Make your {name} yours.</h2>
            <p className="sub">Add-ons that fit {name}. Ask the showroom on WhatsApp for price and stock.</p>
          </div>
          {all ? <a className="btn btn-g" href={all} target="_blank" rel="noopener">Ask about all accessories</a> : null}
        </div>
        <ul className="acc-grid">
          {items.map((item, index) => {
            const ask = whatsappLink(content.whatsapp, `Hi MRIGA, I'd like to know about the ${item.name} for the ${name}.`);
            const icon = ACCESSORY_ICONS[item.icon] ?? ACCESSORY_ICONS.bag;
            return (
              <li key={item.n} className="acc-card" data-reveal style={{ ["--i" as string]: index % 4 }}>
                <div className="acc-pic">
                  {item.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- dynamic /media route
                    <img src={item.photo} alt={item.name} loading="lazy" decoding="async" />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon.path} /></svg>
                  )}
                </div>
                <h3>{item.name}</h3>
                {item.note ? <p>{item.note}</p> : null}
                <span className="acc-price">{item.price || "Ask for price"}</span>
                {ask ? <a className="acc-ask" href={ask} target="_blank" rel="noopener">Ask on WhatsApp</a> : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
