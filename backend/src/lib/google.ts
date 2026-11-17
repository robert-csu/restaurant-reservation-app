import {SSMClient, GetParameterCommand} from "@aws-sdk/client-ssm";
import {requireEnv} from "../lib/env";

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

export class GoogleUnavailableError extends Error {
    status: number | undefined;
    constructor(message: string, status?: number) {
        super(message);
        this.name = "GoogleUnavailableError";
        this.status = status;
    }
}

export async function googleFetch(url: string, options: {method: "GET" | "POST"; fieldMask: string; body?: unknown}): Promise<unknown | null> {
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
}

const PLACE_FIELDS = [
    "id", "displayName", "formattedAddress", "primaryType", "types", "rating", "userRatingCount", "priceLevel", "reservable", "servesVegetarianFood", "websiteUri", "googleMapsUri",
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

export function toRestaurant(raw: unknown): Restaurant | null {
    if(typeof raw !== "object" || raw === null) return null;
    const p = raw as Record<string, unknown>;

    const placeId = str(p.id);
    const name = str((p.displayName as {text?: unknown} | undefined)?.text);
    if(!placeId || !name) return null;

    const price = p.priceLevel;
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
    };
}