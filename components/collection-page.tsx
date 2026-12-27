"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MIRA_COLOURS, MIRA_COLOUR_LINE, MIRA_MOMENTS } from "@/lib/mira";
import { RIVA_COLOURS } from "@/lib/riva";
import { VIRA_COLOURS } from "@/lib/vira";
import { useModels, useSiteContent } from "@/components/site-content";

const TABS = [
  { key: "all", label: "All" },
  { key: "vira", label: "VIRA" },
  { key: "riva", label: "RIVA" },
  { key: "mira", label: "MIRA" },
] as const;
type Filter = (typeof TABS)[number]["key"];

// MIRA's card cross-fades through these rider photos.
const SLIDES = MIRA_MOMENTS.slice(0, 6);

// Explore: a bento of the three models. MIRA leads with a big card of rider photos; RIVA and
// VIRA carry a frosted card that slides up on hover with their story and colours. Every
// "Explore" opens that model's photo lookbook (/collection/<model>); specifications and
// accessories are reached from the Home page.
export function CollectionPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [slide, setSlide] = useState(0);
  const content = useSiteContent();
  const { specs } = useModels();

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    const sync = () => {
      window.clearInterval(timer);
      if (!still.matches) timer = window.setInterval(() => setSlide((current) => (current + 1) % SLIDES.length), 4000);
    };
    sync();
    still.addEventListener("change", sync);
    return () => {
      window.clearInterval(timer);
      still.removeEventListener("change", sync);
    };
  }, []);

  const others = [
    { id: "vira", photo: "/media/vira-3", alt: "VIRA in Racing White", colours: VIRA_COLOURS, tone: "dark" },
    { id: "riva", photo: "/media/riva", alt: "RIVA in Sage Green", colours: RIVA_COLOURS, tone: "light" },
  ] as const;
  const showMira = filter === "all" || filter === "mira";
  const shown = others.filter((item) => filter === "all" || filter === item.id);
  const layout = showMira && shown.length > 0 ? "full" : "single";
  const ticker = [...MIRA_COLOURS, ...RIVA_COLOURS, ...VIRA_COLOURS].map((item) => item.name);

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
        <div className={`xp-bento ${layout}`}>
          {showMira ? (
            <article className="xp-card xp-mira">
              {/* Wide card only: a soft, blurred copy of the photo fills the space beside the whole photo. */}
              {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
              <img className="xp-blur" src={SLIDES[slide].src} alt="" aria-hidden="true" decoding="async" />
              {SLIDES.map((item, index) => (
                // eslint-disable-next-line @next/next/no-img-element -- dynamic /media route
                <img
                  key={item.src}
                  className={index === slide ? "xp-slide on" : "xp-slide"}
                  src={item.src}
                  alt={index === slide ? item.alt : ""}
                  aria-hidden={index === slide ? undefined : true}
                  loading={index < 2 ? "eager" : "lazy"}
                  decoding="async"
                />
              ))}
              <div className="xp-shade" aria-hidden="true" />
              <span className="xp-badge">Star product · on sale</span>
              <div className="xp-dots">
                {SLIDES.map((item, index) => (
                  <button key={item.src} type="button" className={index === slide ? "on" : undefined} onClick={() => setSlide(index)} aria-label={`Show rider photo ${index + 1}`} aria-pressed={index === slide} />
                ))}
              </div>
              <div className="xp-mira-body">
                <h2>MIRA</h2>
                <p className="xp-tag">{specs.mira.tagline}</p>
                <div className="xp-chips">
                  <span><b>{content.lithiumPrice}</b> lithium</span>
                  <span><b>{content.leadPrice}</b> lead-acid</span>
                  <span><b>85 km</b> range</span>
                </div>
                <div className="xp-acts">
                  <Link href="/collection/mira" className="btn xp-btn-w">Explore MIRA · {MIRA_MOMENTS.length} rider photos</Link>
                  <a href="#book" className="btn xp-btn-o">Book a test ride</a>
                </div>
              </div>
            </article>
          ) : null}

          {shown.map((item) => {
            const spec = specs[item.id];
            return (
              <article key={item.id} className={`xp-card xp-side ${item.tone}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
                <img className="xp-photo" src={item.photo} alt={item.alt} loading="lazy" decoding="async" />
                <div className="xp-glass">
                  <div className="xp-glass-head">
                    <h2>{spec.name}</h2>
                    {spec.status ? <span>{spec.status}</span> : null}
                  </div>
                  <p className="xp-tag">{spec.tagline}</p>
                  <p className="xp-text">{spec.summary}</p>
                  <div className="xp-row">
                    <span className="xp-swatches">
                      {item.colours.map((colour) => (
                        <i key={colour.id} title={colour.name} style={{ background: colour.swatch }} />
                      ))}
                    </span>
                    <Link href={`/collection/${item.id}`} className="btn btn-p btn-sm">Explore {spec.name}</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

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
