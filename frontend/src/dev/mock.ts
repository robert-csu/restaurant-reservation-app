// Development-only fake data, so screens can be designed without signing in.
// Open http://localhost:5173/?mock (has a profile), ?mock=noprofile, ?mock=old, or ?mock=slow
// (searches take 4 s, to look at the loading cards). Vite removes this from
// production builds because MOCK is false there.
import type { Profile, RecommendationsResponse, Recommendation, Restaurant } from "../lib/types";

const param = new URLSearchParams(window.location.search).get("mock");
export const MOCK: false | string = import.meta.env.DEV && param !== null ? param || "profile" : false;

export const MOCK_EMAIL = "demo@example.com";

// A warm gradient standing in for a restaurant photo.
const MOCK_PHOTO =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><defs><radialGradient id="g" cx="35%" cy="35%" r="80%"><stop offset="0" stop-color="#c98a4b"/><stop offset=".55" stop-color="#6b2a1f"/><stop offset="1" stop-color="#1e0b0b"/></radialGradient></defs><rect width="480" height="360" fill="url(#g)"/></svg>',
  );

const profile: Profile = {
  profileId: "demo",
  locationText: "Denver, CO",
  budgetLevel: 3,
  partySize: 4,
  cuisinePreferences: [{ cuisineType: "Italian", preferenceType: "Like" }],
  dietaryRestrictions: ["Vegetarian"],
  lastUpdated: "2026-11-17T05:48:44.921Z",
};

function place(
  name: string,
  primaryType: string,
  rating: number,
  count: number,
  price: number,
  reservable: boolean | null,
  veg: boolean | null,
  address: string,
  lat: number,
  lng: number,
  neighborhood: string,
): Restaurant {
  return {
    placeId: name.replace(/\W/g, ""),
    name,
    address,
    primaryType,
    types: [primaryType, "restaurant"],
    rating,
    userRatingCount: count,
    priceLevel: price,
    reservable,
    servesVegetarianFood: veg,
    websiteUri: "https://example.com",
    googleMapsUri: "https://maps.google.com",
    bookingUrl: "https://example.com",
    latitude: lat,
    longitude: lng,
    neighborhood,
    photoUrl: name.startsWith("Charlie") ? null : MOCK_PHOTO,
    photoAuthor: { name: "Sample photographer", uri: null },
  };
}

const booked: [Restaurant, number][] = [
  [place("Tavernetta", "italian_restaurant", 4.6, 2720, 3, true, true, "1889 16th St Mall, Denver, CO 80202", 39.7530, -104.9993, "Union Station"), 0.92],
  [place("Corinne Denver", "restaurant", 4.7, 1840, 2, true, true, "1455 California St, Denver, CO 80202", 39.7437, -104.9900, "Downtown"), 0.52],
  [place("Mother Other", "vegan_restaurant", 4.5, 612, 2, true, true, "675 S Broadway Ste 300, Denver, CO 80209", 39.7037, -104.9876, "Baker"), 0.54],
  [place("BearLeek", "american_restaurant", 4.7, 388, 2, true, null, "1550 Blake St, Denver, CO 80202", 39.7505, -104.9998, "LoDo"), 0.47],
  [place("Earls Kitchen + Bar", "restaurant", 4.7, 3120, 2, true, true, "1600 Glenarm Pl, Denver, CO 80202", 39.7466, -104.9896, "Downtown"), 0.45],
];
const walkIn: [Restaurant, number][] = [
  [place("Mezcaleria Alma", "mexican_restaurant", 4.9, 905, 2, null, null, "1543 Wazee St, Denver, CO 80202", 39.7520, -104.9991, "LoDo"), 0.38],
  [place("Revival Denver Public House", "restaurant", 4.4, 1210, 2, false, true, "630 E 16th Ave, Denver, CO 80203", 39.7426, -104.9776, "Capitol Hill"), 0.36],
  [place("Avanti Food & Beverage", "food_court", 4.5, 6230, 2, false, null, "3200 Pecos St, Denver, CO 80211", 39.7623, -105.0111, "LoHi"), 0.33],
  [place("Charlie Brown's Bar & Grill", "american_restaurant", 4.2, 1430, 1, null, false, "980 Grant St, Denver, CO 80203", 39.7312, -104.9837, "Capitol Hill"), 0.16],
];

// ?mock=old: restaurants as the previous backend sent them (no coordinates, photo or neighborhood).
function asOldBackend(r: Restaurant): Restaurant {
  if (MOCK !== "old") return r;
  const { latitude: _a, longitude: _b, neighborhood: _c, photoUrl: _d, photoAuthor: _e, ...rest } = r;
  return rest as Restaurant;
}

function rank(list: [Restaurant, number][]): Recommendation[] {
  return [...list].sort((a, b) => b[1] - a[1]).map(([restaurant, matchScore], i) => ({ rank: i + 1, matchScore, restaurant: asOldBackend(restaurant) }));
}

// Saved list for the mock (one favorite, one hidden), kept for the visit.
let mockSaved: { placeId: string; status: "FAVORITE" | "HIDDEN"; dateSaved: string }[] = [
  { placeId: "Tavernetta", status: "FAVORITE", dateSaved: "2026-11-28T19:00:00.000Z" },
  { placeId: "MezcaleriaAlma", status: "FAVORITE", dateSaved: "2026-11-27T19:00:00.000Z" },
  { placeId: "CharlieBrownsBarGrill", status: "HIDDEN", dateSaved: "2026-11-26T19:00:00.000Z" },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mockApi(path: string, init: RequestInit = {}): Promise<unknown> {
  if (path.startsWith("/profile") && init.method === "PUT") {
    await wait(600);
    // Echo what was sent, like the real API, and keep it for the rest of the visit.
    Object.assign(profile, JSON.parse(String(init.body)), { lastUpdated: new Date().toISOString() });
    return profile;
  }
  if (path.startsWith("/profile")) {
    await wait(300);
    if (MOCK === "noprofile") throw { mockStatus: 404, code: "PROFILE_NOT_FOUND", message: "No profile" };
    return profile;
  }
  if (path.startsWith("/recommendations")) {
    const q = new URLSearchParams(path.split("?")[1] ?? "");
    await wait(MOCK === "slow" ? 4000 : 900);
    const body: RecommendationsResponse = {
      generatedDate: new Date().toISOString(),
      profileMissing: MOCK === "noprofile",
      searchedFor: {
        location: q.get("location") ?? (MOCK === "noprofile" ? "Current Location" : profile.locationText),
        cuisine: q.get("cuisine"),
        budgetLevel: q.get("budgetLevel") ? Number(q.get("budgetLevel")) : MOCK === "noprofile" ? null : 3,
      },
      withReservation: rank(booked),
      withoutReservation: rank(walkIn),
    };
    // Map-area search: a few made-up places inside the visible area.
    if (q.get("north")) {
      const [n, s, e, w] = ["north", "south", "east", "west"].map((k) => Number(q.get(k)));
      const extra: [Restaurant, number][] = [0, 1, 2, 3].map((i) => {
        const r = place(`Area spot ${n.toFixed(2)}-${i}`, "restaurant", 4.3, 120, 2, i % 2 === 0, null, "Somewhere St, Denver, CO", s + (n - s) * Math.random(), w + (e - w) * Math.random(), "Map area");
        return [r, 0.3];
      });
      body.withReservation = rank(extra.filter(([r]) => r.reservable === true));
      body.withoutReservation = rank(extra.filter(([r]) => r.reservable !== true));
    }
    return body;
  }
  if (path.startsWith("/saved")) {
    await wait(250);
    const id = decodeURIComponent(path.split("/")[2] ?? "");
    if (init.method === "PUT") {
      const item = { placeId: id, status: JSON.parse(String(init.body)).status, dateSaved: new Date().toISOString() };
      mockSaved = [item, ...mockSaved.filter((s) => s.placeId !== id)];
      return item;
    }
    if (init.method === "DELETE") {
      mockSaved = mockSaved.filter((s) => s.placeId !== id);
      return { placeId: id, removed: true };
    }
    return { restaurants: mockSaved };
  }
  if (path.startsWith("/restaurants/")) {
    await wait(400);
    const id = decodeURIComponent((path.split("/")[2] ?? "").split("?")[0]);
    const found = [...booked, ...walkIn].find(([r]) => r.placeId === id);
    if (!found) throw { mockStatus: 404, code: "RESTAURANT_NOT_FOUND", message: "We couldn't find that restaurant." };
    return { restaurant: found[0] };
  }
  return {};
}
