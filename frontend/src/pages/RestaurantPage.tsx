import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "../lib/api";
import type { Restaurant } from "../lib/types";
import { cuisineLabel, dietaryTags, priceLabel } from "../lib/options";
import { Photo } from "../components/RestaurantCard";
import { RestaurantMap } from "../components/RestaurantMap";
import { rememberPhoto } from "../lib/photoCache";
import { rememberPlaces } from "../lib/placeCache";
import { SaveButtons } from "../components/SaveButtons";

interface Props {
  placeId: string;
  /** The restaurant from the current results, if it's there (saves a Google call). */
  known: Restaurant | null;
  matchScore: number | null;
  onBack: () => void;
  backLabel?: string;
}

function reservationText(reservable: boolean | null): string {
  if (reservable === true) return "Takes reservations";
  if (reservable === false) return "No reservations";
  return "Not listed on Google";
}

// One restaurant's page (UC-06 View Details, UC-07 Book). Data is always fresh from Google, never stored.
export function RestaurantPage({ placeId, known, matchScore, onBack, backLabel = "← Back to picks" }: Props) {
  const [fetched, setFetched] = useState<Restaurant | null>(null);
  const [error, setError] = useState("");

  // Ask the API when the restaurant isn't in the results (opened from a link or a refresh),
  // or when it is but its card got no photo (only the first few cards get one, to save
  // Google requests). The page shows the known details right away either way.
  const needsFetch = !known || (!known.photoUrl && !!known.photoName);
  useEffect(() => {
    if (!needsFetch) return;
    let cancelled = false;
    apiFetch<{ restaurant: Restaurant }>(`/restaurants/${encodeURIComponent(placeId)}`)
      .then((res) => {
        if (cancelled) return;
        rememberPhoto(res.restaurant);
        rememberPlaces([res.restaurant]);
        setFetched(res.restaurant);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "We couldn't load this restaurant.");
      });
    return () => {
      cancelled = true;
    };
  }, [placeId, needsFetch]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [placeId]);

  // Fresh data wins once it arrives; a failed photo fetch just leaves the known details showing.
  const r = (fetched?.placeId === placeId ? fetched : null) ?? known;

  const back = (
    <button type="button" className="back" onClick={onBack}>
      {backLabel}
    </button>
  );

  if (!r) {
    return (
      <main className="page place-page">
        {back}
        {error ? <p className="error-text">{error}</p> : <p className="muted">Loading…</p>}
      </main>
    );
  }

  const meta = [cuisineLabel(r.primaryType), priceLabel(r.priceLevel), r.neighborhood].filter(Boolean).join(" · ");
  const tags = dietaryTags(r);

  return (
    <main className="page place-page">
      {back}

      <div className="place">
        <div className="place-main">
          <figure className="place-photo">
            <Photo r={r} className="place-img" />
            {r.photoUrl && r.photoAuthor && (
              <figcaption>
                Photo:{" "}
                {r.photoAuthor.uri ? (
                  <a href={r.photoAuthor.uri} target="_blank" rel="noopener noreferrer">
                    {r.photoAuthor.name}
                  </a>
                ) : (
                  r.photoAuthor.name
                )}
              </figcaption>
            )}
          </figure>

          <header className="place-head">
            <div>
              <h1>{r.name}</h1>
              {meta && <p className="place-meta">{meta}</p>}
            </div>
            {matchScore !== null && <span className="match-badge match-big">{Math.round(matchScore * 100)}% match</span>}
          </header>

          <div className="place-actions">
            {r.bookingUrl && (
              <a className="btn btn-primary btn-big" href={r.bookingUrl} target="_blank" rel="noopener noreferrer">
                {r.reservable === true ? "Book table" : "Visit website"} <span aria-hidden="true">↗</span>
              </a>
            )}
            {r.googleMapsUri && (
              <a className="btn btn-ghost btn-big" href={r.googleMapsUri} target="_blank" rel="noopener noreferrer">
                Open in Google Maps <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>

          <SaveButtons r={r} variant="full" />

          <dl className="facts">
            {r.rating !== null && (
              <div>
                <dt>Rating</dt>
                <dd>
                  ★ {r.rating.toFixed(1)}
                  {r.userRatingCount !== null && <span className="muted"> · {r.userRatingCount.toLocaleString()} reviews</span>}
                </dd>
              </div>
            )}
            {r.address && (
              <div>
                <dt>Address</dt>
                <dd>{r.address}</dd>
              </div>
            )}
            <div>
              <dt>Reservations</dt>
              <dd>{reservationText(r.reservable)}</dd>
            </div>
            <div>
              <dt>Dietary</dt>
              <dd>
                {tags.length > 0 ? (
                  <span className="tags">
                    {tags.map((t) => (
                      <span key={t} className="tag">
                        {t}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="muted">No dietary details from Google</span>
                )}
              </dd>
            </div>
          </dl>

          <p className="allergy">
            Dibs can't guarantee a restaurant is safe for food allergies. Check with the restaurant before you go.
          </p>
        </div>

        <aside className="place-side">
          <RestaurantMap className="map place-map" restaurants={[r]} selectedId={r.placeId} />
          <p className="attribution">Restaurant information from Google Maps</p>
        </aside>
      </div>
    </main>
  );
}
