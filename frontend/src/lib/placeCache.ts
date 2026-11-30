import type { Restaurant } from "./types";

// Restaurants this visit has already seen (from searches or details pages), kept in
// memory only, gone on refresh. The Favorites page uses them so it doesn't ask Google
// again for a place that was just on screen. Nothing is saved to disk or the server:
// Google's terms only allow storing place IDs, and details should be fetched fresh.

const REUSE_FOR_MS = 30 * 60 * 1000;

const places = new Map<string, { r: Restaurant; savedAt: number }>();

export function rememberPlaces(list: Restaurant[]): void {
  const now = Date.now();
  for (const r of list) places.set(r.placeId, { r, savedAt: now });
}

export function knownPlace(placeId: string): Restaurant | null {
  const entry = places.get(placeId);
  if (!entry) return null;
  if (Date.now() - entry.savedAt > REUSE_FOR_MS) {
    places.delete(placeId);
    return null;
  }
  return entry.r;
}
