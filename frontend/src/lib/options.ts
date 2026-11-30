// Cuisine name → Google place type. Must match the backend's CUISINE_TYPES
// (backend/src/lib/preferences.ts), which checks every cuisine the website sends.
export const CUISINE_TYPES: Record<string, string> = {
  "Afghan": "afghani_restaurant",
  "African": "african_restaurant",
  "American": "american_restaurant",
  "Argentinian": "argentinian_restaurant",
  "Barbecue": "barbecue_restaurant",
  "Brazilian": "brazilian_restaurant",
  "Breakfast": "breakfast_restaurant",
  "Brunch": "brunch_restaurant",
  "Burgers": "hamburger_restaurant",
  "Cajun": "cajun_restaurant",
  "Caribbean": "caribbean_restaurant",
  "Chinese": "chinese_restaurant",
  "Cuban": "cuban_restaurant",
  "Dim Sum": "dim_sum_restaurant",
  "Diner": "diner",
  "Ethiopian": "ethiopian_restaurant",
  "Filipino": "filipino_restaurant",
  "Fine Dining": "fine_dining_restaurant",
  "French": "french_restaurant",
  "Gastropub": "gastropub",
  "German": "german_restaurant",
  "Greek": "greek_restaurant",
  "Hawaiian": "hawaiian_restaurant",
  "Hot Pot": "hot_pot_restaurant",
  "Indian": "indian_restaurant",
  "Indonesian": "indonesian_restaurant",
  "Italian": "italian_restaurant",
  "Japanese": "japanese_restaurant",
  "Korean": "korean_restaurant",
  "Korean BBQ": "korean_barbecue_restaurant",
  "Latin American": "latin_american_restaurant",
  "Lebanese": "lebanese_restaurant",
  "Mediterranean": "mediterranean_restaurant",
  "Mexican": "mexican_restaurant",
  "Middle Eastern": "middle_eastern_restaurant",
  "Moroccan": "moroccan_restaurant",
  "Pakistani": "pakistani_restaurant",
  "Persian": "persian_restaurant",
  "Peruvian": "peruvian_restaurant",
  "Pizza": "pizza_restaurant",
  "Ramen": "ramen_restaurant",
  "Seafood": "seafood_restaurant",
  "Soul Food": "soul_food_restaurant",
  "Spanish": "spanish_restaurant",
  "Steakhouse": "steak_house",
  "Sushi": "sushi_restaurant",
  "Tacos": "taco_restaurant",
  "Taiwanese": "taiwanese_restaurant",
  "Tapas": "tapas_restaurant",
  "Tex-Mex": "tex_mex_restaurant",
  "Thai": "thai_restaurant",
  "Turkish": "turkish_restaurant",
  "Vietnamese": "vietnamese_restaurant",
};

export const CUISINES = Object.keys(CUISINE_TYPES);

// Google type → our cuisine name, for nicer labels ("Tex-Mex" rather than "Tex mex").
const TYPE_LABELS = new Map(Object.entries(CUISINE_TYPES).map(([label, type]) => [type, label]));

// Dietary restrictions (must match DIETARY_RESTRICTIONS in backend/src/lib/preferences.ts),
// with how far Google's data can back each one up. Only vegetarian has a true/false field;
// vegan and halal only show up as specialty restaurant types; the rest are search words.
export const DIETARY: { value: string; check: "checked" | "partly" | "best-effort" }[] = [
  { value: "Vegetarian", check: "checked" },
  { value: "Vegan", check: "partly" },
  { value: "Halal", check: "partly" },
  { value: "Gluten-Free", check: "best-effort" },
  { value: "Kosher", check: "best-effort" },
  { value: "Dairy-Free", check: "best-effort" },
];

// Budget is "the most I want to spend", 1–4 (Google's price levels).
export const BUDGETS = [
  { value: 1, label: "$", hint: "Inexpensive" },
  { value: 2, label: "$$", hint: "Moderate" },
  { value: 3, label: "$$$", hint: "Expensive" },
  { value: 4, label: "$$$$", hint: "Very expensive" },
];

export function priceLabel(level: number | null): string | null {
  return level ? "$".repeat(level) : null;
}

import type { Restaurant } from "./types";

// Dietary labels we can back up with Google data. Only vegetarian has a true/false
// field; vegan and halal come from the place type. Nothing else is claimed.
export function dietaryTags(r: Restaurant): string[] {
  const has = (t: string) => r.primaryType === t || (r.types ?? []).includes(t);
  const tags: string[] = [];
  if (r.servesVegetarianFood === true || has("vegetarian_restaurant") || has("vegan_restaurant")) tags.push("Vegetarian-friendly");
  if (has("vegan_restaurant")) tags.push("Vegan restaurant");
  if (has("halal_restaurant")) tags.push("Halal restaurant");
  return tags;
}

// Types too general to be worth showing.
const GENERIC_TYPES = new Set(["restaurant", "food", "point_of_interest", "establishment", "meal_takeaway", "meal_delivery"]);

// "italian_restaurant" → "Italian", "steak_house" → "Steak house". Null for generic types.
export function cuisineLabel(primaryType: string | null): string | null {
  if (!primaryType || GENERIC_TYPES.has(primaryType)) return null;
  const known = TYPE_LABELS.get(primaryType);
  if (known) return known;
  const words = primaryType.replace(/_restaurant$/, "").replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// "620 E 6th Ave, Denver, CO 80203, USA" → "620 E 6th Ave, Denver".
export function shortAddress(address: string | null): string | null {
  if (!address) return null;
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && /^(USA|United States)$/i.test(parts[parts.length - 1])) parts.pop();
  if (parts.length > 1 && /^[A-Z]{2}(\s+\d{5}(-\d{4})?)?$/.test(parts[parts.length - 1])) parts.pop();
  return parts.length > 2 ? `${parts[0]}, ${parts[parts.length - 1]}` : parts.join(", ");
}

export function placeHref(placeId: string): string {
  return `#place-${placeId}`;
}

// "Italian · $$ · ★ 4.6"
export function metaLine(r: Restaurant): string {
  return [cuisineLabel(r.primaryType), priceLabel(r.priceLevel), r.rating !== null ? `★ ${r.rating.toFixed(1)}` : null]
    .filter(Boolean)
    .join(" · ");
}
