import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {GetCommand} from "@aws-sdk/lib-dynamodb";
import {db, PROFILES_TABLE} from "../lib/db";
import {getConsumerId} from "../lib/auth";
import {json} from "../lib/response";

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