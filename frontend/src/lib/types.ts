// Shapes the backend returns. Keep these in step with backend/src.

// GET /profile (backend/src/routes/profile.ts)
export interface Profile {
  profileId: string;
  locationText: string;
  latitude?: number;
  longitude?: number;
  budgetLevel?: number;
  partySize: number;
  cuisinePreferences: { cuisineType: string; preferenceType: "Like" | "Dislike" }[];
  dietaryRestrictions: string[];
  lastUpdated: string;
}

// One restaurant, fetched fresh from Google (backend/src/lib/google.ts). Any field can be unknown.
export interface Restaurant {
  placeId: string;
  name: string;
  address: string | null;
  primaryType: string | null;
  types: string[];
  rating: number | null;
  userRatingCount: number | null;
  priceLevel: number | null;
  reservable: boolean | null;
  servesVegetarianFood: boolean | null;
  websiteUri: string | null;
  googleMapsUri: string | null;
  bookingUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Neighborhood (or city) from Google's address parts. */
  neighborhood: string | null;
  /** Short-lived Google image URL, or null when the place has no photo (or it wasn't fetched). */
  photoUrl: string | null;
  /** Google's photo ID: set when the place has a photo, even if the URL wasn't fetched. */
  photoName?: string | null;
  /** Google requires showing who took the photo. */
  photoAuthor: { name: string; uri: string | null } | null;
}

export interface Recommendation {
  rank: number;
  matchScore: number;
  restaurant: Restaurant;
}

// GET /recommendations (backend/src/routes/recommendations.ts)
export interface RecommendationsResponse {
  generatedDate: string;
  profileMissing: boolean;
  searchedFor: { location: string; cuisine: string | null; budgetLevel: number | null };
  withReservation: Recommendation[];
  withoutReservation: Recommendation[];
  code?: "NO_MATCHES";
  message?: string;
}

// What the search bar sends (UC-05): each field overrides the saved profile for one search.
export interface SearchOverrides {
  location?: string;
  cuisine?: string;
  budgetLevel?: number;
  latitude?: number;
  longitude?: number;
  /** Visible map area, for "search as the map moves". */
  north?: number;
  south?: number;
  east?: number;
  west?: number;
}

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}
