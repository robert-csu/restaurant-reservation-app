import type { ReactNode } from "react";

interface Props {
  onBack: () => void;
  onPreferences: () => void;
}

function Section({ num, id, title, note, children }: { num: string; id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section className="prefs-section" aria-labelledby={id}>
      <div className="prefs-label">
        <span className="prefs-num">{num}</span>
        <h2 id={id}>{title}</h2>
        {note && <p className="muted">{note}</p>}
      </div>
      <div className="prefs-body help-body">{children}</div>
    </section>
  );
}

// How the match score adds up (same weights as backend/src/lib/scoring.ts).
const SCORE_PARTS = [
  { part: "Cuisine you like", weight: "40%", how: "Full marks when the place is one of your liked cuisines. Skipped if you haven't liked any." },
  { part: "Dietary fit", weight: "30%", how: "Based on what Google can confirm (see below). Skipped if you have no dietary needs set." },
  { part: "Google rating", weight: "20%", how: "3.0 stars or lower counts as zero, 5.0 as full marks. No rating counts as halfway." },
];

const DIET_ROWS = [
  { value: "Vegetarian", how: "Checked", detail: "Google says whether a place serves vegetarian food. Cards show “Vegetarian-friendly” only when Google says yes." },
  { value: "Vegan", how: "Partly", detail: "Google tags restaurants that specialize in vegan food. Other places may still have vegan dishes." },
  { value: "Halal", how: "Partly", detail: "Google tags restaurants that specialize in halal food. Other places may still serve halal." },
  { value: "Gluten-free, kosher, dairy-free", how: "Best effort", detail: "Google has no data for these. Dibs adds them to the search words, which can help, but never labels a place with them." },
];

const FAQ = [
  {
    q: "Why does a card show the Dibs cloche instead of a photo?",
    a: "Either Google has no photo of the place, or Dibs has used its free photos for the month. Photos come back on the 1st.",
  },
  {
    q: "It says recommendations are temporarily unavailable.",
    a: "Dibs uses Google's free tier, which has daily and monthly limits. When a limit is reached, searches pause until it resets. Try again later.",
  },
  {
    q: "I liked a cuisine but don't see it in my picks.",
    a: "Your picks come from one broad search near you, and liked cuisines only move places up the list. For one cuisine only, use the search bar: “Show me Thai in Denver”.",
  },
  {
    q: "How do I bring back a restaurant I hid?",
    a: "Open the account menu, choose Favorites & hidden, switch to the Hidden tab, and click the eye icon on its card.",
  },
  {
    q: "Does a search change my saved preferences?",
    a: "No. The search bar on the home page changes the cuisine, place or budget for that one search. Your saved preferences only change on the My preferences page.",
  },
];

// Help & about: how Dibs picks restaurants, what the dietary labels mean, the allergy notice.
export function HelpPage({ onBack, onPreferences }: Props) {
  return (
    <main className="page help-page">
      <header className="prefs-head">
        <p className="eyebrow">Help &amp; about</p>
        <h1>How Dibs works</h1>
        <p className="muted">
          Dibs finds restaurants near you and ranks them by your tastes. When you find one you like, you book it on the
          restaurant's own website or on Google Maps.
        </p>
      </header>

      <div className="help-allergy" role="note">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 3 2.5 20h19L12 3Z" strokeLinejoin="round" />
          <path d="M12 10v4.5M12 17.5v.01" />
        </svg>
        <div>
          <strong>Food allergies</strong>
          <p>
            Dibs can't guarantee a restaurant is safe for food allergies. Dietary labels come from Google and may be missing
            or out of date. Always check with the restaurant before you go.
          </p>
        </div>
      </div>

      <Section num="01" id="help-rank" title="Your picks" note="What the match percentage means, and how the list is split.">
        <p>
          Each restaurant gets a <strong>match score</strong> from 0 to 100%. It's built from up to three parts, and only the
          parts that apply to you count.
        </p>
        <div className="help-table-wrap">
          <table className="help-table">
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col">Weight</th>
                <th scope="col">How it's graded</th>
              </tr>
            </thead>
            <tbody>
              {SCORE_PARTS.map((p) => (
                <tr key={p.part}>
                  <th scope="row">{p.part}</th>
                  <td className="help-weight">{p.weight}</td>
                  <td>{p.how}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="help-list">
          <li>
            <strong>Book ahead</strong> lists places Google confirms take reservations. <strong>Walk in</strong> lists the rest,
            including places where Google doesn't say. Taking reservations doesn't change the score.
          </li>
          <li>Within each list, the best match comes first. Ties go to the higher rating.</li>
          <li>Cuisines you avoid and restaurants you hide never show up.</li>
          <li>Without a saved profile, you get general picks near you, sorted by rating, with no match percentage.</li>
        </ul>
        <div>
          <button type="button" className="btn btn-ghost" onClick={onPreferences}>
            Edit my preferences
          </button>
        </div>
      </Section>

      <Section num="02" id="help-diet" title="Dietary labels" note="Google only confirms vegetarian. Everything else is partial or best effort.">
        <ul className="help-diet">
          {DIET_ROWS.map((d) => (
            <li key={d.value}>
              <div className="help-diet-head">
                <strong>{d.value}</strong>
                <span className={`help-badge help-${d.how.toLowerCase().replace(" ", "-")}`}>{d.how}</span>
              </div>
              <p>{d.detail}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section num="03" id="help-book" title="Booking">
        <p>
          Dibs doesn't take reservations itself. <strong>Book table</strong> opens the restaurant's website, or its Google Maps
          page if it has no website. Booking, payment and cancellations happen there.
        </p>
      </Section>

      <Section num="04" id="help-data" title="Your data">
        <ul className="help-list">
          <li>Dibs saves your preferences and the places you save or hide. For places, only Google's ID for the restaurant is kept.</li>
          <li>Names, ratings, photos and hours are fetched fresh from Google each time, never stored.</li>
          <li>Your location is rounded to about 1 km before it's used.</li>
          <li>You can delete everything, including your sign-in, in Account settings.</li>
        </ul>
      </Section>

      <Section num="05" id="help-faq" title="Questions">
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <footer className="help-foot">
        <p>
          Dibs is a student project for CIS 360. Restaurant information, photos and maps are from Google Maps. Photos belong to
          the people credited with them.
        </p>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Back to restaurants
        </button>
      </footer>
    </main>
  );
}
