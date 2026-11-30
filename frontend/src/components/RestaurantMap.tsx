import { useEffect, useRef } from "react";
import { APIProvider, AdvancedMarker, ColorScheme, Map, useMap } from "@vis.gl/react-google-maps";
import type { Bounds, Restaurant } from "../lib/types";
import { Logo } from "./Logo";
import { forgetPhoto } from "../lib/photoCache";

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY;
const MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID || "DEMO_MAP_ID";
const DENVER = { lat: 39.7392, lng: -104.9903 };

interface Props {
  restaurants: Restaurant[];
  selectedId?: string | null;
  onSelect?: (placeId: string) => void;
  /** Changes when a new search replaces the results; the map then zooms to fit them. */
  fitKey?: string | number;
  /** Called after the user drags or zooms the map, with the visible area. */
  onAreaChange?: (bounds: Bounds) => void;
  className?: string;
}

type Pinned = { r: Restaurant; position: google.maps.LatLngLiteral };

function pinsOf(restaurants: Restaurant[]): Pinned[] {
  return restaurants.flatMap((r) =>
    // Older backends don't send coordinates at all, so check the type, not just null.
    typeof r.latitude === "number" && typeof r.longitude === "number"
      ? [{ r, position: { lat: r.latitude, lng: r.longitude } }]
      : [],
  );
}

// Google map (Google's terms: any map must be a Google Map). Each pin is a small photo:
// a larger rosé square if the place takes reservations, a smaller dashed gray circle if it's walk-in.
export function RestaurantMap({ restaurants, selectedId = null, onSelect, fitKey, onAreaChange, className = "map" }: Props) {
  if (!MAPS_KEY) {
    return (
      <div className={`${className} map-missing`}>
        <p>The map needs a Google Maps browser key.</p>
        <p className="muted">Add VITE_GOOGLE_MAPS_KEY to frontend/.env and restart the dev server.</p>
      </div>
    );
  }

  const pins = pinsOf(restaurants);

  return (
    <APIProvider apiKey={MAPS_KEY}>
      <Map
        className={className}
        mapId={MAP_ID}
        colorScheme={ColorScheme.DARK}
        defaultCenter={pins[0]?.position ?? DENVER}
        defaultZoom={pins.length === 1 ? 15 : 12}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        clickableIcons={false}
      >
        {pins.map(({ r, position }) => {
          const on = r.placeId === selectedId;
          const kind = r.reservable === true ? "pin-book" : "pin-walk";
          return (
            <AdvancedMarker
              key={r.placeId}
              position={position}
              title={`${r.name} (${r.reservable === true ? "takes reservations" : "walk in"})`}
              zIndex={on ? 1000 : r.reservable === true ? 2 : 1}
              onClick={onSelect ? () => onSelect(r.placeId) : undefined}
            >
              <span className={`pin ${kind}${on ? " pin-on" : ""}`}>
                {r.photoUrl ? (
                  <img
                    src={r.photoUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      // Expired link: drop it and show the background instead of a broken image.
                      forgetPhoto(r.placeId);
                      e.currentTarget.style.visibility = "hidden";
                    }}
                  />
                ) : (
                  <Logo size={22} />
                )}
              </span>
            </AdvancedMarker>
          );
        })}
        <MapController pins={pins} selectedId={selectedId} fitKey={fitKey} onAreaChange={onAreaChange} />
      </Map>
    </APIProvider>
  );
}

// Fits the map to new results, follows the selected pin, and reports when the user moves the map.
function MapController({
  pins,
  selectedId,
  fitKey,
  onAreaChange,
}: {
  pins: Pinned[];
  selectedId: string | null;
  fitKey?: string | number;
  onAreaChange?: (bounds: Bounds) => void;
}) {
  const map = useMap();
  // True while the map is moving because of our own code, not the user.
  const programmatic = useRef(false);
  // Latest callback, read inside the map's "idle" listener.
  const onAreaChangeRef = useRef(onAreaChange);
  useEffect(() => {
    onAreaChangeRef.current = onAreaChange;
  }, [onAreaChange]);

  // Fit to the results when a new search replaces them (not when an area search adds to them).
  useEffect(() => {
    if (!map || pins.length === 0) return;
    programmatic.current = true;
    if (pins.length === 1) {
      map.setCenter(pins[0].position);
      map.setZoom(15);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    pins.forEach((p) => bounds.extend(p.position));
    map.fitBounds(bounds, 64);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);

  useEffect(() => {
    const pin = pins.find((p) => p.r.placeId === selectedId);
    if (!map || !pin) return;
    programmatic.current = true;
    map.panTo(pin.position);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId]);

  // "idle" fires once the map stops moving. Only report moves the user made: a drag,
  // a scroll-wheel zoom, or the zoom buttons. Our own fitBounds/panTo never count,
  // so opening the map or clicking a pin doesn't start a search (each one is a Google request).
  useEffect(() => {
    if (!map) return;
    let userMoved = false;
    const markUser = () => {
      userMoved = true;
    };
    const div = map.getDiv();
    const listeners = [
      map.addListener("dragstart", markUser),
      map.addListener("zoom_changed", () => {
        if (!programmatic.current) userMoved = true;
      }),
      map.addListener("idle", () => {
        programmatic.current = false;
        if (!userMoved) return;
        userMoved = false;
        const b = map.getBounds();
        if (!b || !onAreaChangeRef.current) return;
        const ne = b.getNorthEast();
        const sw = b.getSouthWest();
        onAreaChangeRef.current({ north: ne.lat(), east: ne.lng(), south: sw.lat(), west: sw.lng() });
      }),
    ];
    div.addEventListener("wheel", markUser, { passive: true });
    return () => {
      listeners.forEach((l) => l.remove());
      div.removeEventListener("wheel", markUser);
    };
  }, [map]);

  return null;
}
