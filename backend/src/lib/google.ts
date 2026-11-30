import {SSMClient, GetParameterCommand} from "@aws-sdk/client-ssm";
import {requireEnv} from "../lib/env";
import {reserveUsage, reserveUpTo} from "./usage";

const ssm = new SSMClient({});
const GOOGLE_KEY_PARAM = requireEnv("GOOGLE_KEY_PARAM");

let cachedKey: string | undefined;

async function getGoogleKey(): Promise<string>{
    if(cachedKey) {
        return cachedKey;
    }
    const result = await ssm.send(new GetParameterCommand({
        Name: GOOGLE_KEY_PARAM,
        WithDecryption: true
    }));
    const value = result.Parameter?.Value;
    if(!value) throw new Error("Google key parameter is empty");

    cachedKey = value;
    return value;
}

const GOOGLE_TIMEOUT_MS = 4000;
const PHOTO_TIMEOUT_MS = 2500;

export class GoogleUnavailableError extends Error {
    status: number | undefined;
    constructor(message: string, status?: number) {
        super(message);
        this.name = "GoogleUnavailableError";
        this.status = status;
    }
}

export async function googleFetch(url: string, options: {method: "GET" | "POST"; fieldMask: string; usage: "searches" | "details"; body?: unknown}): Promise<unknown | null> {
    // Spending guard: past this month's free amount, act as if Google is unavailable (UC-04 3a).
    if(!(await reserveUsage(options.usage))) {
        throw new GoogleUnavailableError(`Monthly ${options.usage} limit reached`, 429);
    }

    const key = await getGoogleKey();

    let response: Response;
    try{
        response = await fetch(url, {
            method: options.method,
            headers: {
                "X-Goog-Api-Key": key,
                "X-Goog-FieldMask": options.fieldMask,
                "Content-Type": "application/json",
            },
            body: options.body === undefined ? undefined : JSON.stringify(options.body),
            signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
        });
    }
    catch(err) {
        throw new GoogleUnavailableError(`Google request failed: ${(err as Error).name}`);
    }

    if(response.status === 404) return null;

    if(!response.ok){
        const text = await response.text().catch(() => "");
        throw new GoogleUnavailableError(`Google returned ${response.status}: ${text.slice(0, 300)}`, response.status);
    }

    return response.json();
}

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
    neighborhood: string | null;
    photoName: string | null;
    photoUrl: string | null;
    photoAuthor: {name: string; uri: string | null} | null;
}

const PLACE_FIELDS = [
    "id", "displayName", "formattedAddress", "primaryType", "types", "rating", "userRatingCount", "priceLevel", "reservable", "servesVegetarianFood", "websiteUri", "googleMapsUri", "photos", "location", "addressComponents",
];
export const DETAILS_FIELD_MASK = PLACE_FIELDS.join(",");
export const SEARCH_FIELD_MASK = PLACE_FIELDS.map((field) => `places.${field}`).join(",");

const PRICE_LEVELS: Record<string, number> = {
    PRICE_LEVEL_INEXPENSIVE: 1,
    PRICE_LEVEL_MODERATE: 2,
    PRICE_LEVEL_EXPENSIVE: 3,
    PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

function str(value: unknown): string | null{
    return typeof value === "string" && value !== "" ? value : null;
}

function num(value: unknown): number | null{
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function bool(value: unknown): boolean | null{
    return typeof value === "boolean" ? value : null;
}

function webUrl(value: unknown): string | null {
    const s = str(value);
    return s && /^https?:\/\//i.test(s) ? s : null;
}

// The first photo's resource name and its author (Google requires showing the author with the photo).
function firstPhoto(value: unknown): {name: string; author: Restaurant["photoAuthor"]} | null {
    if(!Array.isArray(value) || value.length === 0) return null;
    const photo = value[0] as {name?: unknown; authorAttributions?: {displayName?: unknown; uri?: unknown}[]};
    const name = str(photo.name);
    if(!name) return null;
    const attribution = Array.isArray(photo.authorAttributions) ? photo.authorAttributions[0] : undefined;
    const authorName = str(attribution?.displayName);
    return {name, author: authorName ? {name: authorName, uri: webUrl(attribution?.uri)} : null};
}

// Fills in photoUrl for the given restaurants (only those with a photo), in parallel.
// Photos are reserved against the monthly limit first. Near the limit only the first
// few get one; past it none do, and the website shows its placeholder.
export async function attachPhotos(restaurants: Restaurant[], maxWidthPx = 720): Promise<number> {
    const wanted = restaurants.filter((r) => r.photoName);
    const granted = await reserveUpTo("photos", wanted.length);
    const withPhoto = wanted.slice(0, granted);
    const urls = await Promise.all(withPhoto.map((r) => getPhotoUrl(r.photoName as string, maxWidthPx)));
    withPhoto.forEach((r, i) => {
        r.photoUrl = urls[i];
    });
    return urls.filter(Boolean).length;
}

// Asks Google for a short-lived image URL for one photo. The URL has no API key in it,
// so the browser can load it directly. Returns null on any failure: a missing photo
// should never break a recommendation list. Call attachPhotos instead, which counts usage.
async function getPhotoUrl(photoName: string, maxWidthPx = 720): Promise<string | null> {
    // Shape check only ("places/<id>/photos/<id>"); Google's IDs can use more than letters and digits.
    if(!/^places\/[^/\s]+\/photos\/[^/\s]+$/.test(photoName)) {
        console.error("Photo name has an unexpected shape");
        return null;
    }
    try {
        const key = await getGoogleKey();
        const response = await fetch(
            `https://places.googleapis.com/v1/${encodeURI(photoName)}/media?maxWidthPx=${maxWidthPx}&skipHttpRedirect=true`,
            {headers: {"X-Goog-Api-Key": key}, signal: AbortSignal.timeout(PHOTO_TIMEOUT_MS)},
        );
        if(!response.ok) {
            // Status only: never log the key or the request URL headers.
            console.error(`Google photo request failed with status ${response.status}`);
            return null;
        }
        const data = (await response.json()) as {photoUri?: unknown};
        const url = webUrl(data.photoUri);
        if(!url) console.error("Google photo response had no usable photoUri");
        return url;
    }
    catch(err) {
        console.error(`Google photo request failed: ${(err as Error).name}`);
        return null;
    }
}

// Neighborhood name from Google's address parts, falling back to the city.
function neighborhoodOf(value: unknown): string | null {
    if(!Array.isArray(value)) return null;
    const find = (type: string) => {
        const part = value.find((c) => Array.isArray(c?.types) && c.types.includes(type)) as {shortText?: unknown; longText?: unknown} | undefined;
        return str(part?.shortText) ?? str(part?.longText);
    };
    return find("neighborhood") ?? find("sublocality") ?? find("locality");
}

export function toRestaurant(raw: unknown): Restaurant | null {
    if(typeof raw !== "object" || raw === null) return null;
    const p = raw as Record<string, unknown>;

    const placeId = str(p.id);
    const name = str((p.displayName as {text?: unknown} | undefined)?.text);
    if(!placeId || !name) return null;

    const price = p.priceLevel;
    const photo = firstPhoto(p.photos);
    const location = p.location as {latitude?: unknown; longitude?: unknown} | undefined;
    const websiteUri = webUrl(p.websiteUri);
    const googleMapsUri = webUrl(p.googleMapsUri);

    return {
        placeId,
        name,
        address: str(p.formattedAddress),
        primaryType: str(p.primaryType),
        types: Array.isArray(p.types) ? p.types.filter((t): t is string => typeof t === "string"): [],
        rating: num(p.rating),
        userRatingCount: num(p.userRatingCount),
        priceLevel: typeof price === "string" && Object.hasOwn(PRICE_LEVELS, price) ? PRICE_LEVELS[price] : null,
        reservable: bool(p.reservable),
        servesVegetarianFood: bool(p.servesVegetarianFood),
        websiteUri,
        googleMapsUri,
        bookingUrl: websiteUri ?? googleMapsUri,
        latitude: num(location?.latitude),
        longitude: num(location?.longitude),
        neighborhood: neighborhoodOf(p.addressComponents),
        photoName: photo?.name ?? null,
        photoUrl: null,
        photoAuthor: photo?.author ?? null,
    };
}