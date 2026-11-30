import { useEffect, useState } from "react";

// The signed-in pages. The page lives in the URL hash (#favorites), so the
// browser's back button and refresh work without a router library.
export type View = "discover" | "preferences" | "favorites" | "account" | "help";

const VIEWS: View[] = ["discover", "preferences", "favorites", "account", "help"];

function readHash(): View {
  const name = window.location.hash.replace(/^#/, "");
  return (VIEWS as string[]).includes(name) ? (name as View) : "discover";
}

export function useHashView(): [View, (next: View) => void] {
  const [view, setView] = useState<View>(readHash);

  useEffect(() => {
    const onChange = () => setView(readHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  function go(next: View) {
    window.location.hash = next === "discover" ? "" : next;
    setView(next);
  }

  return [view, go];
}
