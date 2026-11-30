import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {GetCommand} from "@aws-sdk/lib-dynamodb";
import {db, SAVED_TABLE} from "../lib/db";
import {getConsumerId} from "../lib/auth";
import {isPlaceId} from "../lib/placeId";
import {json, error} from "../lib/response";
import {googleFetch, toRestaurant, attachPhotos, DETAILS_FIELD_MASK, GoogleUnavailableError} from "../lib/google";

const PLACES_URL = "https://places.googleapis.com/v1/places";

export const ALLERGY_NOTICE = "This app cannot guarantee the absence of allergens or dietary restrictions in the food served at this restaurant. Please contact the restaurant directly for more information.";

async function fetchDetails(placeId: string): Promise<unknown | null> {
    try{
        return await googleFetch(`${PLACES_URL}/${encodeURIComponent(placeId)}`, {method: "GET", fieldMask: DETAILS_FIELD_MASK, usage: "details"});
    }
    catch(err) {
        if(err instanceof GoogleUnavailableError && err.status === 400) {
            console.error("Google rejected place ID:", err.message);
            return null;
        }
        throw err;
    }
}

export async function getRestaurant(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    const consumerId = getConsumerId(event);

    const placeId = event.pathParameters?.placeId;
    if(!isPlaceId(placeId)) {
        return error(400, "That restaurant ID is not valid.");
    }

    const [raw, saved] = await Promise.all([
        fetchDetails(placeId),
        db.send(new GetCommand({
            TableName: SAVED_TABLE,
            Key: {consumerId, placeId},
            ProjectionExpression: "#status",
            ExpressionAttributeNames: {"#status": "status"}
        })
        ),
    ]);

    const restaurant = toRestaurant(raw);
    if(!restaurant){
        return json(404, {
            code: "RESTAURANT_NOT_FOUND",
            message: "We couldn't find that restaurant.",
        });
    }

    // The website sends havePhoto=1 when it already holds this place's photo from earlier in the visit.
    if(event.queryStringParameters?.havePhoto !== "1") {
        await attachPhotos([restaurant], 1200);
    }

    return json(200, {
        restaurant,
        savedStatus: saved.Item?.status ?? null,
        allergyNotice: ALLERGY_NOTICE,
    });
}