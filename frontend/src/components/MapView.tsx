import { useEffect, useRef, useState } from "react";
import type { Bounds, Recommendation } from "../lib/types";
import { RestaurantMap } from "./RestaurantMap";
import { Photo } from "./RestaurantCard";
import { metaLine } from "../lib/options";

interface Props {
  recs: Recommendation[];
  showMatch: boolean;
  onOpen: (placeId: string) => void;
  /** Changes when a new search replaces the results. */
  fitKey: number;
  /** Search the visible area and add what's found. */
  onSearchArea: (bounds: Bounds) => Promise<void>;
}

// Wait this long after the map stops moving before searching, so a quick
// pan doesn't fire a search (each one is a Google request).
const AREA_SEARCH_DELAY_MS = 700;

function contains(outer: Bounds, inner: Bounds): boolean {
  return inner.north <= outer.north && inner.south >= outer.south && inner.east <= outer.east && inner.west >= outer.west;
}

// "Map" view: every restaurant as a photo pin. Clicking a pin shows a preview card;
// clicking the card opens the restaurant's page. Moving the map searches new areas.
export function MapView({ recs, showMatch, onOpen, fitKey, onSearchArea }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showBook, setShowBook] = useState(true);
  const [showWalk, setShowWalk] = useState(true);
  const [searchingArea, setSearchingArea] = useState(false);

  // Areas already searched since the last full search; moving inside one won't search again.
  const searched = useRef<Bounds[]>([]);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    searched.current = [];
  }, [fitKey]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function handleAreaChange(bounds: Bounds) {
    window.clearTimeout(timer.current);
    if (searched.current.some((b) => contains(b, bounds))) return;
    timer.current = window.setTimeout(async () => {
      searched.current.push(bounds);
      setSearchingArea(true);
      try {
        await onSearchArea(bounds);
      } finally {
        setSearchingArea(false);
      }
    }, AREA_SEARCH_DELAY_MS);
  }

  const visible = recs.filter((rec) => (rec.restaurant.reservable === true ? showBook : showWalk));
  const selected = visible.find((rec) => rec.restaurant.placeId === selectedId) ?? null;
  const bookCount = recs.filter((rec) => rec.restaurant.reservable === true).length;
  const walkCount = recs.length - bookCount;

  return (
    <div className="mapview">
      <RestaurantMap
        className="map mapview-map"
        restaurants={visible.map((rec) => rec.restaurant)}
        selectedId={selectedId}
        onSelect={setSelectedId}
        fitKey={fitKey}
        onAreaChange={handleAreaChange}
      />

      <div className="map-legend" role="group" aria-label="Show on map">
        <button type="button" aria-pressed={showBook} onClick={() => setShowBook((v) => !v)}>
          <i className="legend-book" /> Book ahead <span>{bookCount}</span>
        </button>
        <button type="button" aria-pressed={showWalk} onClick={() => setShowWalk((v) => !v)}>
          <i className="legend-walk" /> Walk in <span>{walkCount}</span>
        </button>
      </div>

      {searchingArea && (
        <div className="area-status" role="status">
          Searching this area…
        </div>
      )}

      {selected && (
        <div className="preview" role="dialog" aria-label={selected.restaurant.name}>
          <button type="button" className="preview-open" onClick={() => onOpen(selected.restaurant.placeId)}>
            <Photo r={selected.restaurant} className="preview-photo" />
            <span className="preview-body">
              <span className="card-line1">
                <span className="card-name">{selected.restaurant.name}</span>
                {showMatch && <span className="match-badge">{Math.round(selected.matchScore * 100)}%</span>}
              </span>
              <span className="card-line2">{metaLine(selected.restaurant)}</span>
              <span className="card-line3">
                {selected.restaurant.reservable === true ? "Takes reservations" : "Walk in"}
                {selected.restaurant.neighborhood ? ` · ${selected.restaurant.neighborhood}` : ""}
              </span>
              <span className="preview-cta">View details →</span>
            </span>
          </button>
          <button type="button" className="preview-close" aria-label="Close preview" onClick={() => setSelectedId(null)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
