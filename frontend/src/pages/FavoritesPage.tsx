import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../lib/api";
import type { Restaurant } from "../lib/types";
import { useSaved } from "../lib/saved";
import type { SavedItem } from "../lib/saved";
import { knownPlace, rememberPlaces } from "../lib/placeCache";
import { knownPhoto, rememberPhoto } from "../lib/photoCache";
import { RestaurantCard, SkeletonCard } from "../components/RestaurantCard";
import { RestaurantPage } from "./RestaurantPage";

interface Props {
  onBack: () => void;
}

type Tab = "FAVORITE" | "HIDDEN";
type Loaded = { r: Restaurant } | { error: string };

// Details requests at a time. Each one is a Google call, so they also count toward the monthly limit.
const AT_ONCE = 3;

// Gets details for saved places: from this visit's memory when possible, otherwise from
// the API (fresh from Google), a few at a time. Results arrive one by one.
function usePlaces(items: SavedItem[]): Record<string, Loaded> {
  const [found, setFound] = useState<Record<string, Loaded>>({});
  const ids = items.map((i) => i.placeId).join(",");

  useEffect(() => {
    let cancelled = false;
    // Places fetched earlier land in memory too, so they're skipped here.
    const missing = (ids ? ids.split(",") : []).filter((id) => !knownPlace(id));

    async function worker() {
      for (let id = missing.shift(); id && !cancelled; id = missing.shift()) {
        const photo = knownPhoto(id);
        try {
          const res = await apiFetch<{ restaurant: Restaurant }>(
            `/restaurants/${encodeURIComponent(id)}${photo ? "?havePhoto=1" : ""}`,
          );
          const r = photo && !res.restaurant.photoUrl ? { ...res.restaurant, ...photo } : res.restaurant;
          rememberPlaces([r]);
          rememberPhoto(r);
          if (!cancelled) setFound((prev) => ({ ...prev, [id]: { r } }));
        } catch (err) {
          const error = err instanceof ApiError ? err.message : "We couldn't load this restaurant.";
          if (!cancelled) setFound((prev) => ({ ...prev, [id]: { error } }));
        }
      }
    }
    Array.from({ length: Math.min(AT_ONCE, missing.length) }, worker);

    return () => {
      cancelled = true;
    };
  }, [ids]);

  // Anything already in this visit's memory shows straight away.
  const fromMemory: Record<string, Loaded> = {};
  for (const id of ids ? ids.split(",") : []) {
    const r = knownPlace(id);
    if (r) fromMemory[id] = { r };
  }
  return { ...found, ...fromMemory };
}

// UC-09 View Favorites, plus the hidden list (UC-10) so hidden places can come back.
export function FavoritesPage({ onBack }: Props) {
  const { items, loaded, loadError, setStatus } = useSaved();
  const [tab, setTab] = useState<Tab>("FAVORITE");
  const [openId, setOpenId] = useState<string | null>(null);

  const favorites = items.filter((i) => i.status === "FAVORITE");
  const hidden = items.filter((i) => i.status === "HIDDEN");
  const shown = tab === "FAVORITE" ? favorites : hidden;
  const places = usePlaces(shown);

  useEffect(() => {
    if (openId === null) window.scrollTo(0, 0);
  }, [openId]);

  if (openId) {
    const got = places[openId];
    return <RestaurantPage placeId={openId} known={got && "r" in got ? got.r : null} matchScore={null} onBack={() => setOpenId(null)} backLabel="← Back to saved" />;
  }

  return (
    <main className="page saved-page">
      <header className="saved-head">
        <p className="eyebrow">Your list</p>
        <h1>Favorites &amp; hidden</h1>
        <p className="muted">Places you saved for later, and places you hid from your picks.</p>

        <div className="tabs" role="tablist" aria-label="Saved lists">
          <button type="button" role="tab" aria-selected={tab === "FAVORITE"} onClick={() => setTab("FAVORITE")}>
            Favorites <span>{favorites.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "HIDDEN"} onClick={() => setTab("HIDDEN")}>
            Hidden <span>{hidden.length}</span>
          </button>
        </div>
      </header>

      {!loaded && (
        <ul className="cards" aria-busy="true" aria-label="Loading saved restaurants">
          {Array.from({ length: 4 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </ul>
      )}

      {loaded && loadError && <p className="pane-message error-text">{loadError}</p>}

      {loaded && !loadError && shown.length === 0 && (
        <section className="saved-empty">
          {tab === "FAVORITE" ? (
            <>
              <h2>No favorites yet</h2>
              <p className="muted">Tap the heart on any restaurant to keep it here for later.</p>
            </>
          ) : (
            <>
              <h2>Nothing hidden</h2>
              <p className="muted">Hide a restaurant and it stays out of your picks. It will be listed here so you can bring it back.</p>
            </>
          )}
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Find restaurants
          </button>
        </section>
      )}

      {/* Both tabs use the same photo cards. The card's corner icon shows its state
          (heart for saved, eye for hidden); clicking it removes or unhides the place. */}
      {loaded && shown.length > 0 && (
        <ul className="cards">
          {shown.map((item) => {
            const got = places[item.placeId];
            if (!got) return <SkeletonCard key={item.placeId} />;
            if ("error" in got) {
              return (
                <li key={item.placeId} className="card saved-broken">
                  <p>{got.error}</p>
                  <button type="button" className="btn-link" onClick={() => setStatus(item.placeId, null)}>
                    {tab === "FAVORITE" ? "Remove from favorites" : "Unhide"}
                  </button>
                </li>
              );
            }
            return (
              <RestaurantCard
                key={item.placeId}
                rec={{ rank: 0, matchScore: 0, restaurant: got.r }}
                showMatch={false}
                onOpen={setOpenId}
              />
            );
          })}
        </ul>
      )}

      {loaded && shown.length > 0 && <p className="attribution">Restaurant information from Google Maps</p>}
    </main>
  );
}
