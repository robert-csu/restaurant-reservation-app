import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {GetCommand} from "@aws-sdk/lib-dynamodb";
import {db, PROFILES_TABLE} from "../lib/db";
import {getConsumerId} from "../lib/auth";
import {json, error} from "../lib/response";
import {googleFetch, toRestaurant, SEARCH_FIELD_MASK} from "../lib/google";
import type {Restaurant} from "../lib/google";
import {CUISINE_TYPES} from "../lib/preferences";
import {parseOverrides, buildSearchOptions, buildTextSearchBody, isCurrentLocation} from "../lib/search";
import {cuisineTypes, scoreRestaurant, buildSections} from "../lib/scoring";
import {listSaved} from "./saved";
import type {Profile} from "./profile";

const SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";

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

    const profile = profileResult.Item as Profile | undefined;
    if(!profile || !profile.locationText || !profile.partySize) {
        return json(404, {
            code: "PROFILE_NOT_FOUND",
            message: "Please set up your profile to get recommendations."
        });
    }

    const options = buildSearchOptions(profile, overrides.value);
    if(isCurrentLocation(options.locationText) && options.latitude === undefined) {
        return error(400, "Please fix the highlighted fields.", {
            location: "Turn on location sharing, or enter a city or ZIP code."
        });
    }

    const raw = await googleFetch(SEARCH_URL, {
        method: "POST",
        fieldMask: SEARCH_FIELD_MASK,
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

    const body = {
        generatedDate: new Date().toISOString(),
        searchedFor: {
            location: options.locationText,
            cuisine: options.cuisine ?? null,
            budgetLevel: options.budgetLevel ?? null,
        },
        ...buildSections(scored),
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