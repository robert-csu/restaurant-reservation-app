import type { View } from "../lib/useHashView";

const COPY: Record<Exclude<View, "discover">, { title: string; body: string }> = {
  preferences: {
    title: "My preferences",
    body: "Your location, party size, budget, cuisines you like or avoid, and dietary needs. The form is the next step we build.",
  },
  favorites: {
    title: "Favorites & hidden",
    body: "Restaurants you saved, and the ones you hid from your results so you can bring them back.",
  },
  account: {
    title: "Account settings",
    body: "Change your password or delete your account and everything saved with it.",
  },
  help: {
    title: "Help & about",
    body: "How Dibs picks restaurants, what the dietary labels mean, and the allergy notice.",
  },
};

interface Props {
  view: Exclude<View, "discover">;
  onBack: () => void;
}

// Stand-in pages for the account menu until each one is built.
export function Placeholder({ view, onBack }: Props) {
  const { title, body } = COPY[view];
  return (
    <main className="page">
      <section className="empty">
        <p className="muted">Coming soon</p>
        <h1>{title}</h1>
        <p className="muted">{body}</p>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Back to restaurants
        </button>
      </section>
    </main>
  );
}
