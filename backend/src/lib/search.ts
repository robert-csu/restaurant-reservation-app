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
}

export interface SearchOptions {
    locationText: string;
    latitude?: number;
    longitude?: number;
    budgetLevel?: number;
    cuisine?: string;
    dietaryRestrictions: string[];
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

    return Object.keys(fields).length > 0 ? {ok: false, fields} : {ok: true, value};
}

export function isCurrentLocation(text: string): boolean {
    return text.trim().toLowerCase() === "current location";
}

export function buildSearchOptions(profile: Profile, overrides: Overrides): SearchOptions {
    const keepSavedCoords = overrides.location === undefined;
    return {
        locationText: overrides.location ?? profile.locationText,
        latitude: keepSavedCoords ? profile.latitude : undefined,
        longitude: keepSavedCoords ? profile.longitude : undefined,
        budgetLevel: overrides.budgetLevel ?? profile.budgetLevel,
        cuisine: overrides.cuisine,
        dietaryRestrictions: profile.dietaryRestrictions
    };
}

export function buildTextSearchBody(searchOptions: SearchOptions): Record<string, unknown> {
    const words = [
        ...searchOptions.dietaryRestrictions.filter((d) => d !== "Vegetarian").map((d) => d.toLowerCase()),
        ...(searchOptions.cuisine ? [searchOptions.cuisine] : []),
        "restaurants",
        ...(isCurrentLocation(searchOptions.locationText) ? [] : [`in ${searchOptions.locationText}`])
    ];

    const body: Record<string, unknown> = {
        textQuery: words.join(" "),
        includedType: searchOptions.cuisine ? CUISINE_TYPES[searchOptions.cuisine] : "restaurant",
        strictTypeFiltering: true,
        pageSize: 20,
        languageCode: "en"
    };

    if(searchOptions.latitude !== undefined && searchOptions.longitude !== undefined) {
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