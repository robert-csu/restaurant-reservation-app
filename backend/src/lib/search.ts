import type {Profile} from "../routes/profile";
import {CUISINE_TYPES, isCuisine} from "./preferences";

const SEARCH_RADIUS_M = 10000;
const PRICE_LEVEL_NAMES = [
    "PRICE_LEVEL_INEXPENSIVE",
    "PRICE_LEVEL_MODERATE",
    "PRICE_LEVEL_EXPENSIVE",
    "PRICE_LEVEL_VERY_EXPENSIVE"
];

export interface Overrides {
    cuisine?: string;
    budgetLevel?: number;
    location?: string;
    latitude?: number;
    longitude?: number;
    bounds?: Bounds;
}

// The visible map area, for "search as the map moves".
export interface Bounds {
    north: number;
    south: number;
    east: number;
    west: number;
}

export interface SearchOptions {
    locationText: string;
    latitude?: number;
    longitude?: number;
    budgetLevel?: number;
    cuisine?: string;
    dietaryRestrictions: string[];
    bounds?: Bounds;
}

export function parseOverrides(query: Record<string, string | undefined> | null): {ok: true; value: Overrides} | {ok:false; fields: Record<string, string>} {
    const q = query ?? {};
    const fields: Record<string, string> = {};
    const value: Overrides = {};

    if(q.cuisine !== undefined){
        if(isCuisine(q.cuisine)) value.cuisine = q.cuisine;
        else fields.cuisine = "Choose a cuisine from the list";
    }

    if(q.budgetLevel !== undefined){
        const n = Number(q.budgetLevel);
        if(Number.isInteger(n) && n >= 1 && n <= 4) value.budgetLevel = n;
        else fields.budgetLevel = "Budget must be from 1 to 4";
    }

    if(q.location !== undefined){
        const loc = q.location.trim();
        if(loc !== "" && loc.length <= 200) value.location = loc;
        else fields.location = "Location must be a non-empty string with a maximum length of 200 characters";
    }

    // Browser location (used when there's no saved profile). Both or neither.
    if(q.latitude !== undefined || q.longitude !== undefined){
        const lat = Number(q.latitude);
        const lng = Number(q.longitude);
        if(q.latitude !== undefined && q.longitude !== undefined && Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
            value.latitude = lat;
            value.longitude = lng;
        }
        else fields.location = "Location coordinates are invalid";
    }

    // Map area: all four edges, or none.
    const edges = [q.north, q.south, q.east, q.west];
    if(edges.some((e) => e !== undefined)){
        const [north, south, east, west] = edges.map(Number);
        const valid = edges.every((e) => e !== undefined) &&
            [north, south, east, west].every(Number.isFinite) &&
            south >= -90 && north <= 90 && south < north &&
            west >= -180 && east <= 180 && west < east;
        if(valid) value.bounds = {north, south, east, west};
        else fields.location = "The map area is invalid";
    }

    return Object.keys(fields).length > 0 ? {ok: false, fields} : {ok: true, value};
}

export function isCurrentLocation(text: string): boolean {
    return text.trim().toLowerCase() === "current location";
}

// The parts of a profile a search uses. With no saved profile, the route passes
// an empty one (no likes, no restrictions) so results are generic for the location.
export type SearchProfile = Pick<Profile, "locationText" | "latitude" | "longitude" | "budgetLevel" | "dietaryRestrictions">;

export function buildSearchOptions(profile: SearchProfile, overrides: Overrides): SearchOptions {
    if(overrides.bounds) {
        return {
            locationText: "Map area",
            budgetLevel: overrides.budgetLevel ?? profile.budgetLevel,
            cuisine: overrides.cuisine,
            dietaryRestrictions: profile.dietaryRestrictions ?? [],
            bounds: overrides.bounds,
        };
    }
    const hasOverrideCoords = overrides.latitude !== undefined && overrides.longitude !== undefined;
    const keepSavedCoords = overrides.location === undefined && !hasOverrideCoords;
    return {
        locationText: overrides.location ?? (hasOverrideCoords ? "Current Location" : profile.locationText),
        latitude: hasOverrideCoords ? overrides.latitude : keepSavedCoords ? profile.latitude : undefined,
        longitude: hasOverrideCoords ? overrides.longitude : keepSavedCoords ? profile.longitude : undefined,
        budgetLevel: overrides.budgetLevel ?? profile.budgetLevel,
        cuisine: overrides.cuisine,
        dietaryRestrictions: profile.dietaryRestrictions ?? []
    };
}

export function buildTextSearchBody(searchOptions: SearchOptions): Record<string, unknown> {
    const words = [
        ...searchOptions.dietaryRestrictions.filter((d) => d !== "Vegetarian").map((d) => d.toLowerCase()),
        ...(searchOptions.cuisine ? [searchOptions.cuisine] : []),
        "restaurants",
        ...(isCurrentLocation(searchOptions.locationText) || searchOptions.bounds ? [] : [`in ${searchOptions.locationText}`])
    ];

    const body: Record<string, unknown> = {
        textQuery: words.join(" "),
        includedType: searchOptions.cuisine ? CUISINE_TYPES[searchOptions.cuisine] : "restaurant",
        strictTypeFiltering: true,
        pageSize: 20,
        languageCode: "en"
    };

    if(searchOptions.bounds) {
        // Only places inside the visible map area.
        const b = searchOptions.bounds;
        body.locationRestriction = {
            rectangle: {
                low: {latitude: b.south, longitude: b.west},
                high: {latitude: b.north, longitude: b.east},
            },
        };
    }
    else if(searchOptions.latitude !== undefined && searchOptions.longitude !== undefined) {
        body.locationBias = {
            circle: {
                center: {latitude: searchOptions.latitude, longitude: searchOptions.longitude},
                radius: SEARCH_RADIUS_M,
            },
        };
    }

    if(searchOptions.budgetLevel !== undefined && searchOptions.budgetLevel < 4) {
        body.priceLevels = PRICE_LEVEL_NAMES.slice(0, searchOptions.budgetLevel);
    }

    return body;
}