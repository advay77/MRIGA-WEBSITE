"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { MIRA_COLOURS, MIRA_COLOUR_LINE, MIRA_MOMENTS } from "@/lib/mira";
import { RIVA_COLOURS } from "@/lib/riva";
import { VIRA_COLOURS } from "@/lib/vira";
import { useModels, useSiteContent } from "@/components/site-content";
import { AccessoryBand } from "@/components/accessory-shelf";

const TABS = [
  { key: "all", label: "All" },
  { key: "vira", label: "VIRA" },
  { key: "riva", label: "RIVA" },
  { key: "mira", label: "MIRA" },
] as const;
type Filter = (typeof TABS)[number]["key"];

type Slide = { src: string; alt: string };

// Every model gets the same wide card: a soft blurred copy of the photo fills the card, the
// whole photo sits on the right and cross-fades through that model's pictures, and the name,
// line and key facts sit on the left. "Explore" opens the model's photo lookbook.
function Showcase({ id, name, tagline, badge, slides, chips, cta, secondary, eager }: {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  slides: readonly Slide[];
  chips: readonly { value: string; label: string }[];
  cta: string;
  secondary?: ReactNode;
  eager?: boolean;
}) {
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    if (slides.length < 2) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    const sync = () => {
      window.clearInterval(timer);
      if (!still.matches) timer = window.setInterval(() => setSlide((current) => (current + 1) % slides.length), 4000);
    };
    sync();
    still.addEventListener("change", sync);
    return () => {
      window.clearInterval(timer);
      still.removeEventListener("change", sync);
    };
  }, [slides.length]);

  return (
    <article className={`xp-card xp-show is-${id}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
      <img className="xp-blur" src={slides[slide].src} alt="" aria-hidden="true" loading={eager ? "eager" : "lazy"} decoding="async" />
      {slides.map((item, index) => (
        // eslint-disable-next-line @next/next/no-img-element -- dynamic /media route
        <img
          key={item.src}
          className={index === slide ? "xp-slide on" : "xp-slide"}
          src={item.src}
          alt={index === slide ? item.alt : ""}
          aria-hidden={index === slide ? undefined : true}
          loading={eager && index < 2 ? "eager" : "lazy"}
          decoding="async"
        />
      ))}
      <div className="xp-shade" aria-hidden="true" />
      <span className="xp-badge">{badge}</span>
      {slides.length > 1 ? (
        <div className="xp-dots">
          <div className="xp-dots-in">
            {slides.map((item, index) => (
              <button key={item.src} type="button" className={index === slide ? "on" : undefined} onClick={() => setSlide(index)} aria-label={`Show ${name} photo ${index + 1}`} aria-pressed={index === slide} />
            ))}
          </div>
        </div>
      ) : null}
      <div className="xp-mira-body">
        <h2>{name}</h2>
        <p className="xp-tag">{tagline}</p>
        <div className="xp-chips">
          {chips.map((chip) => (
            <span key={chip.label}><b>{chip.value}</b> {chip.label}</span>
          ))}
        </div>
        <div className="xp-acts">
          <Link href={`/collection/${id}`} className="btn xp-btn-w">{cta}</Link>
          {secondary}
        </div>
      </div>
    </article>
  );
}

const shotsOf = (model: string, colours: readonly { name: string; shots: readonly string[] }[]): Slide[] =>
  colours.flatMap((colour) => colour.shots.map((src) => ({ src, alt: `${model} in ${colour.name}` })));

const SLIDES = {
  mira: MIRA_MOMENTS.slice(0, 6) as readonly Slide[],
  riva: shotsOf("RIVA", RIVA_COLOURS),
  vira: shotsOf("VIRA", VIRA_COLOURS),
};

// Explore: the three models, each in the same wide card, MIRA first. The tabs show one model.
export function CollectionPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const content = useSiteContent();
  const { specs, accessoryList } = useModels();

  const swatches = (colours: readonly { id: string; name: string; swatch: string }[]) => (
    <span className="xp-swatches is-dark" aria-label={`Colours: ${colours.map((colour) => colour.name).join(", ")}`}>
      {colours.map((colour) => (
        <i key={colour.id} title={colour.name} style={{ background: colour.swatch }} />
      ))}
    </span>
  );
  const facts = (id: "riva" | "vira") => specs[id].highlights.slice(0, 3).map((item) => ({ value: `${item.value}${item.unit ? ` ${item.unit}` : ""}`, label: item.label.split(",")[0].toLowerCase() }));
  const ticker = [...MIRA_COLOURS, ...RIVA_COLOURS, ...VIRA_COLOURS].map((item) => item.name);
  const show = (id: Filter) => filter === "all" || filter === id;

  return (
    <main className="page">
      <section className="phead">
        <div className="wrap">
          <div className="xp-head">
            <div>
              <span className="eyebrow fade-up"><span className="dot"></span>Explore</span>
              <h1 className="h1 mixed"><span className="ln"><span>Meet the</span></span><span className="ln"><span>family.</span></span></h1>
              <p className="lead fade-up d2" style={{ fontSize: "15px" }}>MIRA is on sale now in {MIRA_COLOUR_LINE}. RIVA and VIRA add a full mobile app and keyless entry. Open a model to see it in photos.</p>
            </div>
            <div className="xp-tabs fade-up d3" role="group" aria-label="Filter models">
              {TABS.map((tab) => (
                <button key={tab.key} type="button" className={filter === tab.key ? "on" : undefined} aria-pressed={filter === tab.key} onClick={() => setFilter(tab.key)}>{tab.label}</button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        <div className="xp-bento">
          {show("mira") ? (
            <Showcase
              id="mira"
              name="MIRA"
              tagline={specs.mira.tagline}
              badge="Star product · on sale"
              slides={SLIDES.mira}
              chips={[{ value: content.lithiumPrice, label: "lithium" }, { value: content.leadPrice, label: "lead-acid" }, { value: "85 km", label: "range" }]}
              cta={`Explore MIRA · ${MIRA_MOMENTS.length} rider photos`}
              secondary={<a href="#book" className="btn xp-btn-o">Book a test ride</a>}
              eager
            />
          ) : null}
          {show("riva") ? (
            <Showcase id="riva" name={specs.riva.name} tagline={specs.riva.tagline} badge={specs.riva.status || "Mobile app · keyless"} slides={SLIDES.riva} chips={facts("riva")} cta={`Explore ${specs.riva.name} · ${SLIDES.riva.length} photos`} secondary={swatches(RIVA_COLOURS)} eager={filter === "riva"} />
          ) : null}
          {show("vira") ? (
            <Showcase id="vira" name={specs.vira.name} tagline={specs.vira.tagline} badge={specs.vira.status || "Mobile app · keyless"} slides={SLIDES.vira} chips={facts("vira")} cta={`Explore ${specs.vira.name} · ${SLIDES.vira.length} photos`} secondary={swatches(VIRA_COLOURS)} eager={filter === "vira"} />
          ) : null}
        </div>

        <AccessoryBand items={accessoryList} />

        <div className="xp-ticker" aria-hidden="true">
          <div className="xp-track">
            {[...ticker, ...ticker].map((name, index) => (
              <span key={`${name}-${index}`}>{name} <em>✦</em></span>
            ))}
          </div>
        </div>
      </div>

      <div className="wrap" style={{ paddingTop: "80px" }}>
        <div className="duo">
          <div className="card lt">
            <h3>Want to stock MRIGA?</h3>
            <p className="desc">Send a dealer application. Retailers also get a separate login.</p>
            <div className="acts"><Link href="/dealers" className="btn btn-d btn-sm">Dealer application</Link></div>
          </div>
          <div className="card dk">
            <h3>See MIRA in Rohini.</h3>
            <p className="desc">Book a test ride, or open the showroom map on the contact page.</p>
            <div className="acts"><a href="#book" className="btn btn-p btn-sm">Book a test ride</a></div>
          </div>
        </div>
      </div>
    </main>
  );
}
