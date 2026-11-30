import { useState } from "react";
import type { Recommendation, Restaurant } from "../lib/types";
import { forgetPhoto } from "../lib/photoCache";
import { dietaryTags, metaLine, placeHref } from "../lib/options";
import { Logo } from "./Logo";
import { SaveButtons } from "./SaveButtons";

// Restaurant photo, or a quiet cloche when Google has none (or the link has expired).
export function Photo({ r, className }: { r: Restaurant; className: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (r.photoUrl && r.photoUrl !== failedUrl) {
    return (
      <img
        className={className}
        src={r.photoUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          forgetPhoto(r.placeId);
          setFailedUrl(r.photoUrl);
        }}
      />
    );
  }
  return (
    <span className={`${className} photo-blank`} aria-hidden="true">
      <Logo size={48} />
    </span>
  );
}

interface Props {
  rec: Recommendation;
  showMatch: boolean;
  onOpen: (placeId: string) => void;
}

// One restaurant card: photo on top, then name + match, cuisine · price · rating, neighborhood.
export function RestaurantCard({ rec, showMatch, onOpen }: Props) {
  const r = rec.restaurant;
  const veg = dietaryTags(r).includes("Vegetarian-friendly") ? "Vegetarian-friendly" : null;
  const line3 = [r.neighborhood, veg].filter(Boolean).join(" · ");

  return (
    <li className="card-wrap">
      <a
        className="card"
        href={placeHref(r.placeId)}
        onClick={(e) => {
          e.preventDefault();
          onOpen(r.placeId);
        }}
      >
        <Photo r={r} className="card-photo" />
        <span className="card-body">
          <span className="card-line1">
            <span className="card-name">{r.name}</span>
            {showMatch && <span className="match-badge">{Math.round(rec.matchScore * 100)}%</span>}
          </span>
          <span className="card-line2">{metaLine(r)}</span>
          {line3 && <span className="card-line3">{line3}</span>}
        </span>
      </a>
      {/* Outside the link: a button can't sit inside an <a>. */}
      <SaveButtons r={r} variant="overlay" />
    </li>
  );
}

// Gray placeholder card with a moving shine, shown while a search loads.
export function SkeletonCard() {
  return (
    <li className="card skeleton" aria-hidden="true">
      <span className="sk card-photo" />
      <span className="card-body">
        <span className="sk" style={{ width: "70%", height: 18 }} />
        <span className="sk" style={{ width: "50%", height: 13 }} />
        <span className="sk" style={{ width: "40%", height: 13 }} />
      </span>
    </li>
  );
}
