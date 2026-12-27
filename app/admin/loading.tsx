// Shown while the desk loads its lists and counts, so it never opens blank.
export default function Loading() {
  return (
    <main className="page" aria-busy="true" aria-label="Loading the desk">
      <div className="wrap skel-page">
        <span className="skel skel-title" />
        <div className="skel-grid is-four">
          <span className="skel skel-stat" />
          <span className="skel skel-stat" />
          <span className="skel skel-stat" />
          <span className="skel skel-stat" />
        </div>
        <span className="skel skel-card is-wide" />
      </div>
    </main>
  );
}
