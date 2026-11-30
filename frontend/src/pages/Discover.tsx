import { useEffect, useRef, useState } from "react";
import { apiFetch, ApiError } from "../lib/api";
import { applyPhotoCache, knownPhotoIds } from "../lib/photoCache";
import { rememberPlaces } from "../lib/placeCache";
import { useSaved } from "../lib/saved";
import { getBrowserLocation } from "../lib/location";
import type { Bounds, Profile, Recommendation, RecommendationsResponse, SearchOverrides } from "../lib/types";
import { RestaurantCard, SkeletonCard } from "../components/RestaurantCard";
import { placeHref } from "../lib/options";
import { MapView } from "../components/MapView";
import { SearchBar } from "../components/SearchBar";
import { ProfileModal } from "../components/ProfileModal";
import { RestaurantPage } from "./RestaurantPage";
import { MOCK } from "../dev/mock";

interface Props {
  onReady: () => void;
  onSetUpProfile: () => void;
}

type Status =
  | { kind: "booting" } // first load, covered by the splash screen
  | { kind: "searching" } // a custom search: skeleton cards
  | { kind: "needLocation" } // no profile and no browser location
  | { kind: "error"; message: string }
  | { kind: "ready" };

const MODAL_DISMISSED_KEY = "dibs.profileModalDismissed";

function toQuery(o: SearchOverrides): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(o)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  // Places we already have photos for this visit, so the API skips those photo requests.
  const have = knownPhotoIds();
  if (have) params.set("havePhotos", have);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const fieldMessages = err.fields ? Object.values(err.fields) : [];
    return fieldMessages.length > 0 ? fieldMessages.join(" ") : err.message;
  }
  return "Something went wrong. Please try again.";
}

// Adds an area search's places to the current results (no duplicates), keeping each
// section sorted by match score. Capped so the page stays quick.
const MAX_RESULTS = 80;
function mergeResults(prev: RecommendationsResponse, found: RecommendationsResponse): RecommendationsResponse {
  const seen = new Set([...prev.withReservation, ...prev.withoutReservation].map((r) => r.restaurant.placeId));
  const fresh = [...found.withReservation, ...found.withoutReservation].filter((r) => !seen.has(r.restaurant.placeId));
  const room = Math.max(0, MAX_RESULTS - seen.size);
  const added = fresh.slice(0, room);
  const byScore = (a: Recommendation, b: Recommendation) =>
    b.matchScore - a.matchScore || (b.restaurant.rating ?? 0) - (a.restaurant.rating ?? 0);
  const rank = (list: Recommendation[]) => [...list].sort(byScore).map((r, i) => ({ ...r, rank: i + 1 }));
  return {
    ...prev,
    withReservation: rank([...prev.withReservation, ...added.filter((r) => r.restaurant.reservable === true)]),
    withoutReservation: rank([...prev.withoutReservation, ...added.filter((r) => r.restaurant.reservable !== true)]),
  };
}

// "Tonight's picks" in the evening, "Lunch picks" midday, "Brunch picks" in the morning.
function pickHeading(now = new Date()): string {
  const h = now.getHours();
  if (h >= 5 && h < 11) return "Brunch picks";
  if (h >= 11 && h < 16) return "Lunch picks";
  return "Tonight's picks";
}

// The restaurant page lives in the URL hash (#place-ChIJ...), so refresh and Back work.
function placeFromHash(): string | null {
  const m = window.location.hash.match(/^#place-([\w-]+)$/);
  return m ? m[1] : null;
}

export function Discover({ onReady, onSetUpProfile }: Props) {
  // undefined = still loading, null = the user has no profile yet.
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "booting" });
  const [data, setData] = useState<RecommendationsResponse | null>(null);
  // Dev only: ?mock&view=map opens straight to the map.
  const [view, setView] = useState<"cards" | "map">(() =>
    MOCK && new URLSearchParams(window.location.search).get("view") === "map" ? "map" : "cards",
  );
  const [openId, setOpenId] = useState<string | null>(placeFromHash);
  const [showModal, setShowModal] = useState(false);
  // Goes up with every search that replaces the results (the map refits then).
  const [searchNo, setSearchNo] = useState(0);
  // The filters of the last search, reused when the map searches a new area.
  const lastQuery = useRef<SearchOverrides>({});
  const { statusOf } = useSaved();

  // Each request gets a number; answers to older requests are ignored.
  const requestNo = useRef(0);
  // Where the cards were scrolled to before opening a restaurant.
  const savedScroll = useRef(0);
  const openedFromList = useRef(false);

  useEffect(() => {
    const onHash = () => setOpenId(placeFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Back on the cards: return to where the user was.
  useEffect(() => {
    if (openId === null) window.scrollTo(0, savedScroll.current);
  }, [openId]);

  async function fetchRecs(overrides: SearchOverrides, myNo: number) {
    try {
      const next = applyPhotoCache(await apiFetch<RecommendationsResponse>(`/recommendations${toQuery(overrides)}`));
      if (myNo !== requestNo.current) return;
      rememberPlaces([...next.withReservation, ...next.withoutReservation].map((rec) => rec.restaurant));
      lastQuery.current = overrides;
      setData(next);
      setSearchNo((n) => n + 1);
      setStatus({ kind: "ready" });
    } catch (err) {
      if (myNo !== requestNo.current) return;
      if (err instanceof ApiError && err.code === "PROFILE_NOT_FOUND") setStatus({ kind: "needLocation" });
      else setStatus({ kind: "error", message: errorMessage(err) });
    }
  }

  // First load: profile, then (if needed) the browser location, then recommendations.
  useEffect(() => {
    const myNo = ++requestNo.current;

    (async () => {
      if (MOCK === "searching") {
        setProfile(null);
        setStatus({ kind: "searching" });
        onReady();
        return;
      }

      let loaded: Profile | null = null;
      try {
        loaded = await apiFetch<Profile>("/profile");
      } catch (err) {
        if (!(err instanceof ApiError && err.code === "PROFILE_NOT_FOUND")) {
          if (myNo === requestNo.current) {
            setStatus({ kind: "error", message: errorMessage(err) });
            onReady();
          }
          return;
        }
      }
      if (myNo !== requestNo.current) return;
      setProfile(loaded);

      if (loaded) {
        await fetchRecs({}, myNo);
      } else {
        const where = await getBrowserLocation();
        if (myNo !== requestNo.current) return;
        setCoords(where);
        if (where) await fetchRecs({ ...where }, myNo);
        else setStatus({ kind: "needLocation" });
        if (sessionStorage.getItem(MODAL_DISMISSED_KEY) !== "1") setShowModal(true);
      }
      if (myNo === requestNo.current) onReady();
    })();
    // Runs once per visit to this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A custom search from the sentence bar.
  function search(overrides: SearchOverrides) {
    const myNo = ++requestNo.current;
    const query = { ...overrides };
    // No profile and no typed location: search near the browser location.
    if (!profile && !query.location && coords) Object.assign(query, coords);
    setStatus({ kind: "searching" });
    fetchRecs(query, myNo);
  }

  // Map moved to a new area: search there with the same filters and add new places.
  async function searchArea(bounds: Bounds) {
    const { cuisine, budgetLevel } = lastQuery.current;
    try {
      const found = applyPhotoCache(
        await apiFetch<RecommendationsResponse>(`/recommendations${toQuery({ cuisine, budgetLevel, ...bounds })}`),
      );
      rememberPlaces([...found.withReservation, ...found.withoutReservation].map((rec) => rec.restaurant));
      setData((prev) => (prev ? mergeResults(prev, found) : found));
    } catch (err) {
      console.error("Area search failed:", err instanceof ApiError ? err.message : err);
    }
  }

  function openPlace(placeId: string) {
    savedScroll.current = window.scrollY;
    openedFromList.current = true;
    window.location.hash = placeHref(placeId);
  }

  function closePlace() {
    // Use the browser's history when we came from the list, so Back/Forward stay in step.
    if (openedFromList.current) {
      openedFromList.current = false;
      window.history.back();
    } else {
      window.location.hash = "";
    }
  }

  function closeModal() {
    sessionStorage.setItem(MODAL_DISMISSED_KEY, "1");
    setShowModal(false);
  }

  const showMatch = !!profile;
  // A place hidden on this page disappears right away (the API leaves it out of later searches).
  const notHidden = (rec: Recommendation) => statusOf(rec.restaurant.placeId) !== "HIDDEN";
  const withReservation = data ? data.withReservation.filter(notHidden) : [];
  const withoutReservation = data ? data.withoutReservation.filter(notHidden) : [];
  const recs: Recommendation[] = [...withReservation, ...withoutReservation];
  const allRecs: Recommendation[] = data ? [...data.withReservation, ...data.withoutReservation] : [];

  if (openId) {
    const rec = allRecs.find((x) => x.restaurant.placeId === openId) ?? null;
    return (
      <RestaurantPage
        placeId={openId}
        known={rec?.restaurant ?? null}
        matchScore={showMatch && rec ? rec.matchScore : null}
        onBack={closePlace}
      />
    );
  }

  const location = data?.searchedFor.location ?? profile?.locationText ?? null;
  const nearMe = !location || location.toLowerCase() === "current location";
  const subline = [
    nearMe ? "Near you" : `Near ${location}`,
    status.kind === "ready" ? `${recs.length} places` : null,
    status.kind === "ready" ? (showMatch ? "sorted by your match" : "sorted by rating") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="page">
      <header className="hero">
        <h1>{status.kind === "needLocation" ? "Where to?" : pickHeading()}</h1>
        <p className="hero-sub">{subline}</p>

        <div className="hero-row">
          <SearchBar
            onSearch={search}
            busy={status.kind === "searching"}
            current={{ location, budgetLevel: data?.searchedFor.budgetLevel ?? profile?.budgetLevel ?? null }}
          />
          {status.kind === "ready" && recs.length > 0 && (
            <div className="toggle" role="group" aria-label="View">
              <button type="button" aria-pressed={view === "cards"} aria-label="Cards" title="Cards" onClick={() => setView("cards")}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <rect x="3" y="3" width="8" height="8" fill="currentColor" />
                  <rect x="13" y="3" width="8" height="8" fill="currentColor" />
                  <rect x="3" y="13" width="8" height="8" fill="currentColor" />
                  <rect x="13" y="13" width="8" height="8" fill="currentColor" />
                </svg>
              </button>
              <button type="button" aria-pressed={view === "map"} aria-label="Map" title="Map" onClick={() => setView("map")}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <circle cx="12" cy="12" r="9" />
                  <ellipse cx="12" cy="12" rx="4" ry="9" />
                  <path d="M12 3v18M3 12h18M4.5 7.5h15M4.5 16.5h15" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {profile === null && status.kind !== "booting" && (
          <div className="strip" role="note">
            <p>
              <strong>Your profile isn't set up.</strong> These are general picks near you, not matched to your tastes.
            </p>
            <button type="button" className="strip-action" onClick={onSetUpProfile}>
              Set up profile
            </button>
          </div>
        )}
      </header>

      {status.kind === "searching" && (
        <ul className="cards" aria-busy="true" aria-label="Loading restaurants">
          {Array.from({ length: 8 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </ul>
      )}

      {status.kind === "needLocation" && (
        <p className="pane-message">Type a city or ZIP code above, or allow location access in your browser and reload.</p>
      )}

      {status.kind === "error" && <p className="pane-message error-text">{status.message}</p>}

      {status.kind === "ready" && recs.length === 0 && (
        <p className="pane-message">No restaurants matched. Try another cuisine or budget, or update your profile.</p>
      )}

      {status.kind === "ready" && data && recs.length > 0 && view === "map" && (
        <MapView recs={recs} showMatch={showMatch} onOpen={openPlace} fitKey={searchNo} onSearchArea={searchArea} />
      )}

      {status.kind === "ready" && data && recs.length > 0 && view === "cards" && (
        <>
          <Group kind="book" recs={withReservation} showMatch={showMatch} onOpen={openPlace} />
          <Group kind="walk" recs={withoutReservation} showMatch={showMatch} onOpen={openPlace} />
          <p className="attribution">Restaurant information from Google Maps</p>
        </>
      )}

      {showModal && (
        <ProfileModal
          onClose={closeModal}
          onSetUp={() => {
            closeModal();
            onSetUpProfile();
          }}
        />
      )}
    </main>
  );
}

const GROUPS = {
  book: {
    title: "Book ahead",
    text: "These take reservations. Lock in your table before you go.",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  walk: {
    title: "Walk in",
    text: "No online booking listed. Just show up, or call ahead.",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <circle cx="13" cy="4.5" r="2" fill="currentColor" />
        <path d="m10 21 2-6 3 3v3M8 12l3-4 3 2 3 1M12 15l-1-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
};

function Group({
  kind,
  recs,
  showMatch,
  onOpen,
}: {
  kind: "book" | "walk";
  recs: Recommendation[];
  showMatch: boolean;
  onOpen: (id: string) => void;
}) {
  if (recs.length === 0) return null;
  const g = GROUPS[kind];
  return (
    <section className={`group group-${kind}`} aria-labelledby={`group-${kind}`}>
      <header className="group-head">
        <span className="group-icon">{g.icon}</span>
        <div>
          <h2 id={`group-${kind}`}>
            {g.title} <span className="group-count">{recs.length}</span>
          </h2>
          <p>{g.text}</p>
        </div>
      </header>
      <ul className="cards">
        {recs.map((rec) => (
          <RestaurantCard key={rec.restaurant.placeId} rec={rec} showMatch={showMatch} onOpen={onOpen} />
        ))}
      </ul>
    </section>
  );
}
