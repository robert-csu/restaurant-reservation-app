import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {GetCommand} from "@aws-sdk/lib-dynamodb";
import {db, PROFILES_TABLE} from "../lib/db";
import {getConsumerId} from "../lib/auth";
import {json, error} from "../lib/response";
import {googleFetch, toRestaurant, attachPhotos, SEARCH_FIELD_MASK} from "../lib/google";
import type {Restaurant} from "../lib/google";
import {CUISINE_TYPES} from "../lib/preferences";
import {parseOverrides, buildSearchOptions, buildTextSearchBody, isCurrentLocation} from "../lib/search";
import {cuisineTypes, scoreRestaurant, buildSections} from "../lib/scoring";
import {listSaved} from "./saved";
import {isPlaceId} from "../lib/placeId";
import type {Profile} from "./profile";

const SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";

// Place IDs the website already holds photos for ("id1,id2,..."). Invalid IDs are
// ignored rather than rejected: this is only a hint to save photo requests.
const MAX_HAVE_PHOTOS = 60;
function parseHavePhotos(value: string | undefined): Set<string> {
    if(!value) return new Set();
    return new Set(value.split(",", MAX_HAVE_PHOTOS).filter(isPlaceId));
}

export async function getRecommendations(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    const consumerId = getConsumerId(event);

    const overrides = parseOverrides(event.queryStringParameters);
    if(!overrides.ok) {
        return error(400, "Please fix the highlighted fields.", overrides.fields);
    }

    const [profileResult, saved] = await Promise.all([
        db.send(new GetCommand({
            TableName: PROFILES_TABLE,
            Key: {consumerId}
        })),
        listSaved(consumerId),
    ]);

    const savedProfile = profileResult.Item as Profile | undefined;
    const profileMissing = !savedProfile || !savedProfile.locationText || !savedProfile.partySize;
    const hasLocation = overrides.value.location !== undefined || overrides.value.latitude !== undefined || overrides.value.bounds !== undefined;

    // No profile and no location to search near: the website sends the user to set one up.
    if(profileMissing && !hasLocation) {
        return json(404, {
            code: "PROFILE_NOT_FOUND",
            message: "Please set up your profile to get recommendations."
        });
    }

    // No profile but a location: a generic search (no likes, dislikes or dietary needs).
    const profile: Pick<Profile, "locationText" | "latitude" | "longitude" | "budgetLevel" | "dietaryRestrictions" | "cuisinePreferences"> =
        !savedProfile || profileMissing
            ? {locationText: "Current Location", dietaryRestrictions: [], cuisinePreferences: []}
            : savedProfile;

    const options = buildSearchOptions(profile, overrides.value);
    if(isCurrentLocation(options.locationText) && options.latitude === undefined) {
        return error(400, "Please fix the highlighted fields.", {
            location: "Turn on location sharing, or enter a city or ZIP code."
        });
    }

    const raw = await googleFetch(SEARCH_URL, {
        method: "POST",
        fieldMask: SEARCH_FIELD_MASK,
        usage: "searches",
        body: buildTextSearchBody(options),
    });
    const places = (raw as {places?: unknown[]} | null)?.places ?? [];

    const preferences = profile.cuisinePreferences ?? [];
    const hidden = new Set(
        saved.filter((s) => s.status === "HIDDEN").map((s) => s.placeId)
    );
    const disliked = cuisineTypes(preferences, "Dislike");
    const liked = options.cuisine ? new Set([CUISINE_TYPES[options.cuisine]]) : cuisineTypes(preferences, "Like");

    const restaurants = places.map(toRestaurant).filter((r): r is Restaurant => r !== null).filter((r) => !hidden.has(r.placeId)).filter((r) => options.cuisine !== undefined || r.primaryType === null || !disliked.has(r.primaryType));

    const scored = restaurants.map((r) => ({
        matchScore: scoreRestaurant(r, liked, profile.dietaryRestrictions ?? []),
        restaurant: r,
    }));
    const sections = buildSections(scored);

    // A photo for every card, in the order the website shows them, except places the
    // website already has a photo for from earlier in the visit. The monthly photo
    // limit (see lib/usage.ts) decides when to stop; past it, cards show a placeholder.
    const havePhotos = parseHavePhotos(event.queryStringParameters?.havePhotos);
    const shown = [...sections.withReservation, ...sections.withoutReservation].map((rec) => rec.restaurant);
    const needed = shown.filter((r) => !havePhotos.has(r.placeId));
    const loaded = await attachPhotos(needed);
    // Counts only, no place details.
    console.log(`Photos: ${loaded} of ${needed.length} loaded, ${shown.length - needed.length} reused by the website`);

    const body = {
        generatedDate: new Date().toISOString(),
        profileMissing,
        searchedFor: {
            location: options.locationText,
            cuisine: options.cuisine ?? null,
            budgetLevel: options.budgetLevel ?? null,
        },
        ...sections,
    };

    if(scored.length === 0){
        return json(200, {
            ...body, 
            code: "NO_MATCHES",
            message: "No restaurants matched your preferences. Try adjusting your filters.",
        });
    }

    return json(200, body);
}