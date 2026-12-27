import { getSiteContent } from "@/lib/content";
import { DEALER_VIDEOS } from "@/lib/dealers";
import { AboutReel, StoryVideo } from "@/components/about-media";

// About: who MRIGA is, the mission and vision, how it started, the founders and the Rohini
// showroom. Every line comes from site content, so the admin can change it; the year and the
// founders' role lines stay hidden until the admin fills them in.
export async function AboutPage() {
  const content = await getSiteContent();
  const founded = content.aboutFounded.trim();
  const founders = [
    { name: content.founder2, role: content.founder2Role.trim(), slot: "founder-ashish" },
    { name: content.founder3, role: content.founder3Role.trim(), slot: "founder-jiten" },
  ];
  const timeline = [
    { when: "The idea", what: "A trip from Hong Kong into China", detail: "Roads full of electric scooters, and one question: why not in India?" },
    { when: founded || "The start", what: "MRIGA is founded", detail: `${content.founder2} and ${content.founder3} start the company in New Delhi.` },
    { when: "First scooter", what: "MIRA goes on sale", detail: "Our first scooter, made for everyday city rides." },
    { when: "Showroom", what: "The Rohini showroom opens", detail: "Sales, test rides and after-sales in one place." },
    { when: "Next", what: "RIVA and VIRA join the range", detail: "Connected, keyless scooters for riders who want more." },
  ];
  const showroom = [
    { slot: "dealer-showroom-1", label: "From the street" },
    { slot: "dealer-showroom-2", label: "The entrance" },
    { slot: "dealer-showroom-3", label: "The floor" },
    { slot: "dealer-showroom-4", label: "MIRA corner" },
  ];
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`MRIGA ${content.address}`)}`;

  return (
    <main className="page ab">
      <section className="wrap ab-hero">
        <div className="ab-hero-copy">
          <p className="ab-kicker">About MRIGA</p>
          <h1 className="ab-h1">Electric scooters, made for Indian roads and Indian budgets.</h1>
          <p className="ab-lead">{content.aboutLead} We make three scooters, MIRA, RIVA and VIRA, and sell and service them from our own showroom.</p>
          <dl className={founded ? "ab-facts" : "ab-facts is-two"}>
            {founded ? <div><dt>Started</dt><dd>{founded}</dd></div> : null}
            <div><dt>Founded by</dt><dd>{content.founder2}, {content.founder3}</dd></div>
            <div><dt>Based in</dt><dd>Rohini, New Delhi</dd></div>
          </dl>
        </div>
        <StoryVideo src={DEALER_VIDEOS.ourStory.src} poster={DEALER_VIDEOS.ourStory.poster} label={DEALER_VIDEOS.ourStory.label} />
      </section>

      <section className="ab-band">
        <div className="wrap ab-mv">
          <div>
            <h2>Our mission</h2>
            <p>{content.aboutMission}</p>
          </div>
          <div>
            <h2>Our vision</h2>
            <p>{content.aboutVision}</p>
          </div>
        </div>
      </section>

      <section className="wrap ab-start">
        <div className="ab-start-copy">
          <h2 className="ab-h2">How it started.</h2>
          <p>Our founder often travels to China for the family&apos;s garment business. On one trip from Hong Kong into China, the roads were full of electric scooters. Back home, the air was getting worse, petrol kept getting dearer, and not everyone can pay for an expensive EV. So the idea was simple: launch EV scooters in India, and give riders a quality product at a fair price.</p>
        </div>
        <ol className="ab-timeline">
          {timeline.map((item) => (
            <li key={item.what}>
              <b className="ab-when">{item.when}</b>
              <div><b>{item.what}</b><span>{item.detail}</span></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap ab-people">
        <h2 className="ab-h2">The people behind MRIGA.</h2>
        <div className="ab-founders">
          {founders.map((person) => (
            <article key={person.slot} className="ab-founder">
              <div className="ab-frame ab-portrait">
                {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
                <img src={`/media/${person.slot}`} alt={person.name} loading="lazy" />
              </div>
              <div className="ab-founder-copy">
                <h3>{person.name}</h3>
                <span>Founder</span>
                {person.role ? <p>{person.role}</p> : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap ab-showroom">
        <div className="ab-showroom-head">
          <h2 className="ab-h2">Our Rohini showroom.</h2>
          <p>All three scooters on one floor, in every colour, with test rides and after-sales under the same roof.</p>
        </div>
        <div className="ab-gallery">
          <AboutReel className="ab-tall" src={DEALER_VIDEOS.showroomTour.src} poster={DEALER_VIDEOS.showroomTour.poster} label={DEALER_VIDEOS.showroomTour.label} tag="Showroom tour" />
          {showroom.slice(0, 2).map((item) => (
            <figure key={item.slot} className="ab-frame ab-photo">
              {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
              <img src={`/media/${item.slot}`} alt={`MRIGA showroom: ${item.label}`} loading="lazy" />
              <figcaption className="ab-cap">{item.label}</figcaption>
            </figure>
          ))}
          <AboutReel className="ab-tall" src={DEALER_VIDEOS.storeWalk.src} poster={DEALER_VIDEOS.storeWalk.poster} label={DEALER_VIDEOS.storeWalk.label} tag="Walk through the store" />
          {showroom.slice(2).map((item) => (
            <figure key={item.slot} className="ab-frame ab-photo">
              {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
              <img src={`/media/${item.slot}`} alt={`MRIGA showroom: ${item.label}`} loading="lazy" />
              <figcaption className="ab-cap">{item.label}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="wrap ab-visit-wrap">
        <div className="ab-visit">
          <div className="ab-visit-copy">
            <h2>Come and ride one.</h2>
            <p>{content.address}<br />Showroom <a href={`tel:${content.phoneHref}`}>{content.phone}</a></p>
            <div className="ab-acts">
              <a href="#book" className="btn btn-p">Book a test ride</a>
              <a href={directions} target="_blank" rel="noopener noreferrer" className="btn ab-btn-o">Get directions</a>
            </div>
          </div>
          <div className="ab-visit-photo">
            {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
            <img src="/media/dealer-showroom-5" alt="MRIGA logo wall inside the showroom" loading="lazy" />
          </div>
        </div>
      </section>
    </main>
  );
}
