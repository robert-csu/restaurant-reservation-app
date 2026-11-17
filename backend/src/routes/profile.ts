import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {GetCommand, PutCommand} from "@aws-sdk/lib-dynamodb";
import {db, PROFILES_TABLE} from "../lib/db";
import {getConsumerId} from "../lib/auth";
import {json, error} from "../lib/response";
import { randomUUID } from "node:crypto";
import { DIETARY_RESTRICTIONS, isCuisine, isDietaryRestriction } from "../lib/preferences";

export interface Profile {
    profileId: string;
    locationText: string;
    latitude?: number,
    longitude?: number,
    budgetLevel?: number,
    partySize: number,
    cuisinePreferences:{cuisineType: string; preferenceType: "Like" | "Dislike"}[];
    dietaryRestrictions: string[];
    lastUpdated: string;
}

export async function getProfile(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    const consumerId = getConsumerId(event);

    const result = await db.send(new GetCommand({
        TableName: PROFILES_TABLE, Key: {consumerId}
    }));

    if(!result.Item) {
        return json(404, {code: "PROFILE_NOT_FOUND", message: "Please set up your profile to get recommendations."});
    }

    const {consumerId: _ignored, ...profile} = result.Item;
    return json(200, profile);
}

export type ProfileInput = Omit<Profile, "profileId" | "lastUpdated">;

type ValidationResults =
    | {ok: true; value: ProfileInput}
    | {ok: false; fields: Record<string, string>};

function isWholeNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value);
}

function inRange(value: unknown, min: number, max: number): value is number {
    return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function validateProfile(body: Record<string, unknown>): ValidationResults {
    const fields: Record<string, string> = {};
    const{
        locationText, latitude, longitude, budgetLevel, partySize, cuisinePreferences = [], dietaryRestrictions = []
    } = body;

    // Location Check
    const location = typeof locationText === "string" ? locationText.trim() : "";
    if(location === "") {
        fields.locationText = "Location is required";
    }
    else if(location.length > 200) {
        fields.locationText = "Location must be 200 characters or less";
    }

    // Party Size Check
    if(!isWholeNumber(partySize) || partySize < 1 || partySize > 20) {
        fields.partySize = "Party size must be a whole number between 1 and 20";
    }

    // Budget Level Check
    if(budgetLevel !== undefined && (!isWholeNumber(budgetLevel) || budgetLevel < 1 || budgetLevel > 4)) {
        fields.budgetLevel = "Budget level must be a whole number between 1 and 4";
    }

    // Coordinate Pair Check
    if ((latitude === undefined) !== (longitude === undefined)) {
        fields.latitude = "Latitude and longitude must be sent together.";
        fields.longitude = "Latitude and longitude must be sent together.";
    }

    // Latitude Check
    if(latitude !== undefined && (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
        fields.latitude = "Latitude must be a finite number between -90 and 90";
    }

    // Longitude Check
    if(longitude !== undefined && (typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
        fields.longitude = "Longitude must be a finite number between -180 and 180";
    }

    // Cuisine Preferences Check
    const cuisines: ProfileInput["cuisinePreferences"] = [];
    if(!Array.isArray(cuisinePreferences)) {
        fields.cuisinePreferences = "Cuisine preferences must be a list";
    }
    else{
        const seen = new Set<string>();
        for(const item of cuisinePreferences) {
            const type = item?.cuisineType;
            const pref = item?.preferenceType;
            if(!isCuisine(type) || (pref !== "Like" && pref !== "Dislike")) {
                fields.cuisinePreferences = "Each cuisine needs a type from the list and Like or Dislike";
                break;
            }
            if(seen.has(type)) {
                fields.cuisinePreferences = `${type} is listed more than once`;
                break;
            }
            seen.add(type);
            cuisines.push({cuisineType: type, preferenceType: pref});
        }
    }

    // Dietary Restrictions Check
    if(!Array.isArray(dietaryRestrictions) || !dietaryRestrictions.every(isDietaryRestriction)) {
        fields.dietaryRestrictions = `Dietary restrictions must come from: ${DIETARY_RESTRICTIONS.join(", ")}.`;
    }

    if(Object.keys(fields).length > 0) {
        return {ok: false, fields};
    }

    return {
        ok: true,
        value: {
            locationText: location,
            latitude: latitude as number | undefined,
            longitude: longitude as number | undefined,
            budgetLevel: budgetLevel as number | undefined,
            partySize: partySize as number,
            cuisinePreferences: cuisines,
            dietaryRestrictions: [...new Set(dietaryRestrictions as string[])],
        },
    };
}

// PUT /profile
export async function putProfile(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    const consumerId = getConsumerId(event);

    let body: unknown;
    try{
        body = JSON.parse(event.body ?? "");
    }
    catch{
        return error(400, "Request body must be valid JSON");
    }
    if(typeof body !== "object" || body === null || Array.isArray(body)) {
        return error(400, "Request body must be a JSON Object");
    }

    const result = validateProfile(body as Record<string, unknown>);
    if(!result.ok) {
        return error(400, "Please fix highlighted fields.", result.fields);
    }

    const existing = await db.send(new GetCommand({
        TableName: PROFILES_TABLE,
        Key: {consumerId},
        ProjectionExpression: "profileId",
    }));

    const profile: Profile = {
        ...result.value,
        profileId: (existing.Item?.profileId as string | undefined) ?? randomUUID(),
        lastUpdated: new Date().toISOString(),
    };

    await db.send(new PutCommand({
        TableName: PROFILES_TABLE,
        Item: {consumerId, ...profile},
    }));

    return json(200, profile);
}