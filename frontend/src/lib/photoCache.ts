import type { RecommendationsResponse, Restaurant } from "./types";

// Photos this visit has already loaded, kept in memory only (gone on refresh).
// Each search tells the API which places we already have photos for, so it doesn't
// spend a Google photo request on them again. Nothing is saved to disk or the server:
// Google's terms only allow storing place IDs.
//
// Google's photo links expire, so an entry is only reused for a while. If a reused
// link fails anyway, the image falls back to the placeholder and the entry is dropped.

const REUSE_FOR_MS = 30 * 60 * 1000;
// Most place IDs to send in one request (keeps the URL short).
const MAX_SENT = 60;

type Entry = { photoUrl: string; photoAuthor: Restaurant["photoAuthor"]; savedAt: number };
const photos = new Map<string, Entry>();

function fresh(placeId: string): Entry | null {
  const entry = photos.get(placeId);
  if (!entry) return null;
  if (Date.now() - entry.savedAt > REUSE_FOR_MS) {
    photos.delete(placeId);
    return null;
  }
  return entry;
}

export function rememberPhoto(r: Restaurant): void {
  if (r.photoUrl) photos.set(r.placeId, { photoUrl: r.photoUrl, photoAuthor: r.photoAuthor, savedAt: Date.now() });
}

// A saved photo for one place, or null.
export function knownPhoto(placeId: string): Pick<Restaurant, "photoUrl" | "photoAuthor"> | null {
  const entry = fresh(placeId);
  return entry ? { photoUrl: entry.photoUrl, photoAuthor: entry.photoAuthor } : null;
}

export function forgetPhoto(placeId: string): void {
  photos.delete(placeId);
}

// Comma-separated place IDs we already hold photos for (newest first), for the API.
export function knownPhotoIds(): string {
  const ids = [...photos.keys()].filter((id) => fresh(id)).reverse();
  return ids.slice(0, MAX_SENT).join(",");
}

// Remembers new photos from a response and fills in the ones the API skipped.
export function applyPhotoCache(res: RecommendationsResponse): RecommendationsResponse {
  const fill = (r: Restaurant): Restaurant => {
    if (r.photoUrl) {
      rememberPhoto(r);
      return r;
    }
    const entry = fresh(r.placeId);
    return entry ? { ...r, photoUrl: entry.photoUrl, photoAuthor: entry.photoAuthor } : r;
  };
  return {
    ...res,
    withReservation: res.withReservation.map((rec) => ({ ...rec, restaurant: fill(rec.restaurant) })),
    withoutReservation: res.withoutReservation.map((rec) => ({ ...rec, restaurant: fill(rec.restaurant) })),
  };
}
