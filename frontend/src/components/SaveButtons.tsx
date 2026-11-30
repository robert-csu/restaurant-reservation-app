import { useSaved } from "../lib/saved";
import type { Restaurant } from "../lib/types";

const Heart = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path
      d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

const EyeOff = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M3 12s3.5-6 9-6c1.6 0 3 .5 4.2 1.2M21 12s-3.5 6-9 6c-1.6 0-3-.5-4.2-1.2" />
    <path d="M9.9 14.1a3 3 0 0 1 4.2-4.2M4 20 20 4" />
  </svg>
);

interface Props {
  r: Restaurant;
  /** "overlay": small icon buttons on a card photo. "full": labeled buttons on the details page. */
  variant: "overlay" | "full";
}

// Save to favorites (UC-08) and hide from results (UC-10). A place is one or the other:
// saving a hidden place un-hides it, and hiding a favorite removes it from favorites.
export function SaveButtons({ r, variant }: Props) {
  const { statusOf, setStatus } = useSaved();
  const status = statusOf(r.placeId);
  const fav = status === "FAVORITE";
  const hidden = status === "HIDDEN";

  const toggleFav = () => setStatus(r.placeId, fav ? null : "FAVORITE", r.name);
  const toggleHide = () => setStatus(r.placeId, hidden ? null : "HIDDEN", r.name);

  // On a card: a saved or hidden place keeps just that one icon, always showing (it can't
  // be both). Otherwise both icons appear when the cursor is over the card: Save, then Hide.
  if (variant === "overlay") {
    return (
      <div className={`card-actions${status ? " is-set" : ""}`}>
        {!hidden && (
          <button
            type="button"
            className={`icon-btn${fav ? " is-on" : ""}`}
            aria-pressed={fav}
            aria-label={fav ? `Remove ${r.name} from favorites` : `Save ${r.name} to favorites`}
            title={fav ? "Saved · click to remove" : "Save"}
            onClick={toggleFav}
          >
            <Heart filled={fav} />
          </button>
        )}
        {!fav && (
          <button
            type="button"
            className={`icon-btn${hidden ? " is-on is-hidden" : ""}`}
            aria-pressed={hidden}
            aria-label={hidden ? `Show ${r.name} in my picks again` : `Hide ${r.name} from my picks`}
            title={hidden ? "Hidden · click to unhide" : "Hide from my picks"}
            onClick={toggleHide}
          >
            <EyeOff />
          </button>
        )}
      </div>
    );
  }

  // A two-sided switch: a glowing knob slides under Save or Hide. Tapping the lit side
  // again turns it off, and the knob fades out (neither saved nor hidden).
  return (
    <div className={`save-switch${fav ? " on-save" : hidden ? " on-hide" : ""}`} role="group" aria-label="Save or hide">
      <span className="save-knob" aria-hidden="true" />
      <button type="button" aria-pressed={fav} onClick={toggleFav} title={fav ? "Remove from favorites" : "Save to favorites"}>
        <Heart filled={fav} /> Save
      </button>
      <button type="button" aria-pressed={hidden} onClick={toggleHide} title={hidden ? "Show in my picks again" : "Hide from my picks"}>
        <EyeOff /> Hide
      </button>
    </div>
  );
}
