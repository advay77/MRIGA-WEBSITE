"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { submitDealerApplication, trackDealerApplication } from "@/lib/actions";
import { useModels, useSiteContent } from "@/components/site-content";
import { SEND_FAILED, sendWithTurnstile, Turnstile } from "@/components/turnstile";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { statusInfo } from "@/lib/leads";
import {
  APPLY_PHOTOS, DEALER_VIDEOS, HERO_REELS, JOURNEY, MORE_VIDEOS, OWNER_VIDEOS, RANGE, SHOWROOM_PHOTOS, STORY, TRACK_REACHED, TRACK_STEPS, WALL_PHOTOS,
  type DealerVideo, type RangeItem,
} from "@/lib/dealers";

const MODELS = ["MIRA", "RIVA", "VIRA"] as const;
type ModelKey = (typeof MODELS)[number];
type Sent = { who: string; reference: string; location: string; model: ModelKey; name: string };
type Tracked = { reference: string; status: string; model: string; location: string; sent: string; updated: string | null };

const NAV = [
  ["Showroom", "showroom"], ["How we work", "how"], ["Owners", "owners"], ["Range", "range"],
  ["Videos and photos", "media"], ["Track", "track"], ["Questions", "faq"], ["Apply", "apply"],
] as const;

// One switch for every looping video on the page (the Pause videos button and Reduce Motion).
const Paused = createContext(false);

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return reduced;
}

// A silent looping video that plays only while it is on screen and not paused.
function Reel({ video, className = "", sound = false, videoRef }: { video: DealerVideo; className?: string; sound?: boolean; videoRef?: (el: HTMLVideoElement | null) => void }) {
  const paused = useContext(Paused);
  const own = useRef<HTMLVideoElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = own.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const el = own.current;
    if (!el) return;
    if (visible && !paused) el.play().catch(() => {});
    else el.pause();
  }, [visible, paused]);

  return (
    <div className={`dl-frame dl-reel ${className}`}>
      <video
        ref={(el) => { own.current = el; videoRef?.(el); }}
        src={video.src}
        poster={video.poster}
        muted={!sound}
        loop
        playsInline
        preload="none"
        aria-label={video.label}
      />
      <span className="dl-vtag">Video</span>
    </div>
  );
}

function Blank({ className = "" }: { className?: string }) {
  return <div className={`dl-frame dl-blank ${className}`} aria-hidden="true"><img src="/media/logo" alt="" /></div>;
}

function Photo({ slot, label, className = "", caption }: { slot: string; label: string; className?: string; caption?: string }) {
  return (
    <figure className={`dl-frame ${className}`}>
      <img src={`/media/${slot}`} alt={label} loading="lazy" />
      {caption ? <figcaption className="dl-cap">{caption}</figcaption> : null}
    </figure>
  );
}

function Stage({ item, model }: { item: RangeItem; model: string }) {
  if (!item) return <Blank className="dl-stage-media is-tall" />;
  if (item.kind === "video") return <Reel key={item.src} video={item} className="dl-stage-media is-tall" />;
  return <Photo key={item.slot} slot={item.slot} label={item.label} className="dl-stage-media is-photo" caption={model} />;
}

function when(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function DealersPage() {
  const content = useSiteContent();
  const { specs } = useModels();
  const reduced = usePrefersReducedMotion();
  const [pausedByUser, setPausedByUser] = useState(false);
  const paused = pausedByUser || reduced;

  const [model, setModel] = useState<ModelKey>("MIRA");
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [check, setCheck] = useState(0);

  const [tracking, setTracking] = useState(false);
  const [trackErr, setTrackErr] = useState("");
  const [tracked, setTracked] = useState<Tracked | null>(null);
  const [trackCheck, setTrackCheck] = useState(0);

  const [openFaq, setOpenFaq] = useState(0);
  const story = useRef<HTMLVideoElement | null>(null);
  const [sound, setSound] = useState(false);

  const range = RANGE[model];
  const counts = {
    videos: range.filter((item) => item?.kind === "video").length,
    photos: range.filter((item) => item?.kind === "photo").length,
  };
  const spec = specs[model.toLowerCase() as "mira" | "riva" | "vira"];
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`MRIGA ${content.address}`)}`;

  function pick(next: ModelKey) {
    setModel(next);
    setShown(0);
  }

  function toggleSound() {
    const el = story.current;
    const on = !sound;
    if (el) {
      el.muted = !on;
      if (on) {
        el.currentTime = 0;
        el.play().catch(() => {});
      }
    }
    setSound(on);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setErr("");
    const values = new FormData(form);
    const result = await sendWithTurnstile(form, (data) => data.set("model", model), submitDealerApplication, () => setCheck((value) => value + 1));
    setBusy(false);
    if (!result?.ok) {
      setErr(result?.error || SEND_FAILED);
      return;
    }
    setSent({ who: result.who, reference: result.reference, model, name: String(values.get("name") || ""), location: String(values.get("location") || "") });
  }

  async function onTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setTracking(true);
    setTrackErr("");
    const result = await sendWithTurnstile(form, () => {}, trackDealerApplication, () => setTrackCheck((value) => value + 1));
    setTracking(false);
    if (!result?.ok) {
      setTracked(null);
      setTrackErr(result?.error || SEND_FAILED);
      return;
    }
    setTracked(result);
  }

  const reached = tracked ? TRACK_REACHED[tracked.status] ?? 0 : null;
  const pill = tracked ? statusInfo("dealer", tracked.status) : null;

  const faq = [
    { q: "Which models can I stock?", a: `MIRA, RIVA and VIRA. MIRA is on sale now. Tell us in the form which one you want, and the team will talk you through the others on the call.` },
    { q: "Do I need documents to apply?", a: "No. Your name, location, phone number and the model you want are enough to start. The team will tell you what is needed later." },
    { q: "What warranty do my customers get?", a: `${content.lithiumDetail} ${content.leadDetail}` },
    { q: "Who handles service after the sale?", a: `Every MRIGA rider can call the after-sales number, ${content.servicePhone}.` },
    { q: "How do I follow my application?", a: "Enter your reference and phone number under Track your application. Once you are approved, log in as a retailer to see every enquiry in one place." },
  ];

  return (
    <Paused.Provider value={paused}>
      <main className="page dl">
        <section className="dl-hero wrap">
          <div className="dl-hero-copy">
            <p className="dl-kicker">For showrooms and dealers</p>
            <h1 className="dl-h1">Sell MRIGA.</h1>
            <p className="dl-lead">Stock MIRA, RIVA and VIRA in your showroom. Leave four details, we call you, and you can follow your application here until you are approved.</p>
            <div className="dl-row">
              <a href="#apply" className="btn dl-btn-p">Become a dealer</a>
              <a href="#track" className="btn dl-btn-g">Track my application</a>
            </div>
            <button type="button" className="dl-pause" aria-pressed={pausedByUser} onClick={() => setPausedByUser((value) => !value)} disabled={reduced}>
              {paused ? "Play videos" : "Pause videos"}
            </button>
          </div>
          <div className="dl-hero-reels">
            {HERO_REELS.map((video, index) => <Reel key={video.src} video={video} className={`r${index}`} />)}
          </div>
        </section>

        <nav className="dl-nav" aria-label="On this page">
          <div className="wrap dl-nav-in">
            {NAV.map(([label, id]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </div>
        </nav>

        <div className="wrap dl-body">
          <section id="showroom" className="dl-sec dl-split">
            <div className="dl-side">
              <h2 className="dl-h2">Come see the Rohini showroom.</h2>
              <p className="dl-p">All three models stand side by side, in every colour. Ride them, talk to the team and see how we sell before you sign up.</p>
              <dl className="dl-facts">
                <dt>Address</dt><dd>{content.address}</dd>
                <dt>Showroom</dt><dd><a href={`tel:${content.phoneHref}`}>{content.phone}</a></dd>
                <dt>After-sales</dt><dd>{content.servicePhone}</dd>
              </dl>
              <div className="dl-row">
                <a href={mapLink} target="_blank" rel="noopener" className="btn dl-btn-w">Get directions</a>
                <WhatsAppButton message="Hi MRIGA, I want to visit the Rohini showroom to talk about becoming a dealer." className="btn dl-btn-g">Plan a visit on WhatsApp</WhatsAppButton>
              </div>
            </div>
            <div className="dl-showroom">
              <Reel video={DEALER_VIDEOS.showroomTour} className="dl-showroom-tour" />
              {SHOWROOM_PHOTOS.map((item) => <Photo key={item.slot} slot={item.slot} label={`Rohini showroom: ${item.label.toLowerCase()}`} caption={item.label} />)}
            </div>
          </section>

          <section id="how" className="dl-sec">
            <div className="dl-head">
              <h2 className="dl-h2">How we work with you.</h2>
              <p className="dl-p">From your first message to your first sale, here is what happens and who does what.</p>
            </div>
            <ol className="dl-journey">
              {JOURNEY.map((step, index) => (
                <li key={step.title}>
                  <span className="dl-num">{index + 1}</span>
                  <b>{step.title}</b>
                  <span>{step.body}</span>
                  <small>{step.who}</small>
                </li>
              ))}
            </ol>
            <div className="dl-duo">
              <div className="dl-card is-dark">
                <h3 className="dl-h3">Your customers are looked after.</h3>
                <ul className="dl-list">
                  <li>{content.lithiumDetail}</li>
                  <li>{content.leadDetail}</li>
                  <li>One after-sales number for every MRIGA rider: {content.servicePhone}.</li>
                  <li>Test rides booked on this website send riders to the showroom.</li>
                </ul>
              </div>
              <div className="dl-card">
                <h3 className="dl-h3">The people you will deal with.</h3>
                <div className="dl-founders">
                  <Photo slot="founder-ashish" label={content.founder2} className="dl-founder" />
                  <Photo slot="founder-jiten" label={content.founder3} className="dl-founder" />
                  <p><b>{content.founder2}</b><span>Founder</span></p>
                  <p><b>{content.founder3}</b><span>Founder</span></p>
                </div>
              </div>
            </div>
            <div className="dl-story">
              <Reel video={DEALER_VIDEOS.ourStory} sound={sound} videoRef={(el) => { story.current = el; }} />
              <div>
                <h3 className="dl-h3">How MRIGA started.</h3>
                <p className="dl-p">{STORY}</p>
                <button type="button" className="btn dl-btn-p" aria-pressed={sound} onClick={toggleSound}>{sound ? "Mute" : "Play with sound"}</button>
              </div>
            </div>
          </section>

          <section id="owners" className="dl-sec">
            <div className="dl-head">
              <h2 className="dl-h2">What owners say.</h2>
              <p className="dl-p">Riders and showroom owners, asked straight after an exhibition or a test ride.</p>
            </div>
            <div className="dl-quad">
              {OWNER_VIDEOS.map((item) => (
                <figure key={item.question} className="dl-owner">
                  {item.video ? <Reel video={item.video} /> : <Blank />}
                  <figcaption>{item.question}</figcaption>
                </figure>
              ))}
            </div>
          </section>

          <section id="range" className="dl-sec">
            <div className="dl-head dl-head-row">
              <h2 className="dl-h2">The range you will stock.</h2>
              <div className="dl-tabs" role="tablist" aria-label="Models">
                {MODELS.map((key) => (
                  <button key={key} type="button" role="tab" aria-selected={model === key} className={model === key ? "on" : undefined} onClick={() => pick(key)}>{key}</button>
                ))}
              </div>
            </div>
            <div className="dl-range">
              <div className="dl-stage"><Stage item={range[shown]} model={model} /></div>
              <div className="dl-range-side">
                <div className="dl-card is-dark">
                  <b className="dl-model">{model}</b>
                  <span>{spec.tagline}</span>
                  <Link href={`/catalogue/${model.toLowerCase()}`} className="dl-link">Download the {model} catalogue (PDF)</Link>
                </div>
                <p className="dl-count">{counts.videos} {counts.videos === 1 ? "video" : "videos"}, {counts.photos} photos</p>
                <div className="dl-thumbs">
                  {range.map((item, index) => (
                    <button key={index} type="button" aria-pressed={shown === index} className={shown === index ? "on" : undefined} onClick={() => setShown(index)} aria-label={item ? `Show ${item.label}` : "Empty video space"}>
                      {item?.kind === "photo" ? <img src={`/media/${item.slot}`} alt="" loading="lazy" /> : item?.kind === "video" ? <img src={item.poster} alt="" loading="lazy" /> : null}
                      <span>{item?.kind === "photo" ? "Photo" : "Video"}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section id="media" className="dl-sec">
            <div className="dl-head dl-head-row">
              <h2 className="dl-h2">Videos.</h2>
              <p className="dl-p">New videos from the showroom and the road.</p>
            </div>
            <div className="dl-reels">
              {MORE_VIDEOS.map((item, index) => (item ? <Reel key={item.src} video={item} /> : <Blank key={index} />))}
            </div>
            <h2 className="dl-h2 dl-gap">Photos.</h2>
            <div className="dl-wall">
              {WALL_PHOTOS.map((item) => <Photo key={item.slot} slot={item.slot} label={item.label} />)}
            </div>
          </section>

          <section id="track" className="dl-sec dl-track">
            <form className="dl-card is-dark dl-form" onSubmit={onTrack} noValidate>
              <h2 className="dl-h2 is-small">Track your application.</h2>
              <p className="dl-p">Use the reference we sent you and the phone number you applied with.</p>
              <label className="dl-fld">Reference<input name="reference" required autoComplete="off" placeholder="MRG-DLR-123456" maxLength={20} defaultValue={sent?.reference} /></label>
              <label className="dl-fld">Phone number<input name="phone" required inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" maxLength={24} /></label>
              <Turnstile key={trackCheck} action="dealer_track" />
              {trackErr ? <p className="err" role="alert">{trackErr}</p> : null}
              <button type="submit" className="btn dl-btn-p" disabled={tracking}>{tracking ? <span className="spinner" /> : null}{tracking ? "Checking…" : "Check status"}</button>
              <Link href="/login" className="dl-link">Approved retailers: log in to see every enquiry</Link>
            </form>
            <div className="dl-card dl-status" aria-live="polite">
              {tracked && pill ? (
                <>
                  <div className="dl-status-h">
                    <div><b>{tracked.reference}</b><span>{tracked.model}, {tracked.location}. Sent {when(tracked.sent)}.{tracked.updated ? ` Updated ${when(tracked.updated)}.` : ""}</span></div>
                    <span className={`acct-pill ${pill.tone}`}>{pill.label}</span>
                  </div>
                  <ol className="dl-steps">
                    {TRACK_STEPS.map((step, index) => {
                      const rejected = reached === -1 && index === 1;
                      const done = reached !== null && reached >= 0 && index <= reached;
                      return (
                        <li key={step.title} className={rejected ? "is-off" : done ? "is-done" : undefined}>
                          <span className="dl-dot">{rejected ? "×" : done ? "✓" : index + 1}</span>
                          <div><b>{rejected ? "Not approved this time" : step.title}</b><span>{rejected ? "The team tells you why on the call. You can apply again later." : step.body}</span></div>
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : (
                <>
                  <h3 className="dl-h3">Every step, in one place.</h3>
                  <ol className="dl-steps">
                    {TRACK_STEPS.map((step, index) => (
                      <li key={step.title}><span className="dl-dot">{index + 1}</span><div><b>{step.title}</b><span>{step.body}</span></div></li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          </section>

          <section id="faq" className="dl-sec dl-split">
            <h2 className="dl-h2">Questions dealers ask.</h2>
            <div className="dl-faq">
              {faq.map((item, index) => (
                <div key={item.q} className={openFaq === index ? "open" : undefined}>
                  <button type="button" aria-expanded={openFaq === index} aria-controls={`dl-faq-${index}`} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}>
                    {item.q}<span aria-hidden="true">+</span>
                  </button>
                  <div id={`dl-faq-${index}`} className="dl-faq-a" hidden={openFaq !== index}><p>{item.a}</p></div>
                </div>
              ))}
            </div>
          </section>

          <section id="apply" className="dl-sec dl-apply">
            <div className="dl-apply-media">
              {APPLY_PHOTOS.map((item, index) => <Photo key={item.slot} slot={item.slot} label={item.label} className={`a${index}`} />)}
            </div>
            <div className="dl-card dl-form-card">
              {sent ? (
                <div className="dl-form">
                  <h2 className="dl-h2 is-small">Thank you, {sent.who}.</h2>
                  <p className="dl-p">Your reference is <b>{sent.reference}</b>. Our team will call you soon about {sent.model} for {sent.location}. Keep the reference to track your application above.</p>
                  <div className="dl-row">
                    <WhatsAppButton message={`Hi MRIGA, I want to become a dealer. Reference ${sent.reference}. Name: ${sent.name}. Location: ${sent.location}. Model: ${sent.model}.`}>
                      Continue on WhatsApp
                    </WhatsAppButton>
                    <a href="#track" className="btn dl-btn-g">Track it</a>
                    <button type="button" className="btn dl-btn-g" onClick={() => { setSent(null); setErr(""); }}>Send another enquiry</button>
                  </div>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="dl-form" noValidate>
                  <h2 className="dl-h2 is-small">Become a dealer</h2>
                  <p className="dl-p">Takes under a minute. No documents needed now. You get a reference to track it.</p>
                  <label className="dl-fld">Your name<input name="name" required autoComplete="name" placeholder="Full name" maxLength={80} /></label>
                  <label className="dl-fld">Location<input name="location" required autoComplete="address-level2" placeholder="City or area, e.g. Pitampura, Delhi" maxLength={120} /></label>
                  <label className="dl-fld">Phone number<input name="phone" required inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" maxLength={24} /></label>
                  <div className="dl-fld">
                    <span id="d-model">Which model</span>
                    <div className="dl-pick" role="radiogroup" aria-labelledby="d-model">
                      {MODELS.map((key) => (
                        <button type="button" role="radio" key={key} aria-checked={model === key} className={model === key ? "on" : undefined} onClick={() => pick(key)}>{key}</button>
                      ))}
                    </div>
                  </div>
                  <Turnstile key={check} action="dealer" />
                  {err ? <p className="err" role="alert">{err}</p> : null}
                  <button type="submit" className="btn dl-btn-p" disabled={busy}>
                    {busy ? <span className="spinner" /> : null}
                    {busy ? "Sending…" : "Send enquiry"}
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>
    </Paused.Provider>
  );
}
