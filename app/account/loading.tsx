import { SiteFrame } from "@/components/site-frame";

// Shown while My account loads its bookings, so the page never opens blank.
export default function Loading() {
  return (
    <SiteFrame>
      <main className="page acct" aria-busy="true" aria-label="Loading your account">
        <div className="wrap skel-page">
          <span className="skel skel-line is-short" />
          <span className="skel skel-title" />
          <div className="skel-grid">
            <span className="skel skel-card" />
            <span className="skel skel-card" />
          </div>
        </div>
      </main>
    </SiteFrame>
  );
}
