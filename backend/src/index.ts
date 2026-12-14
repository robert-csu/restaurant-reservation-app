import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {json, error, setRequestOrigin} from "./lib/response";
import {getProfile, putProfile} from "./routes/profile";
import {getSaved, putSaved, deleteSaved} from "./routes/saved";
import {GoogleUnavailableError} from "./lib/google";
import {getRestaurant} from "../src/routes/restaurants";
import {deleteAccount} from "./routes/account";
import {getRecommendations} from "./routes/recommendations"

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    // Header names can arrive in any case.
    setRequestOrigin(event.headers?.origin ?? event.headers?.Origin);
    try{
        const route = `${event.httpMethod} ${event.resource}`;
        switch(route){
            case "GET /profile":
                return await getProfile(event);
            case "PUT /profile":
                return await putProfile(event);
            case "GET /saved":
                return await getSaved(event);
            case "PUT /saved/{placeId}":
                return await putSaved(event);
            case "DELETE /saved/{placeId}":
                return await deleteSaved(event);
            case "GET /restaurants/{placeId}":
                return await getRestaurant(event);
            case "DELETE /account":
                return await deleteAccount(event);
            case "GET /recommendations":
                return await getRecommendations(event);
            default:
                return error(404, "Route not found.");
        }
    }
    catch (err){
        if(err instanceof GoogleUnavailableError) {
            console.error("Google unavailable:", err.message);
            return json(503, {
                code: "GOOGLE_UNAVAILABLE",
                message: "Restaurant information is temporarily unavailable. Please try again later."
            });
        }
        console.error("Unhandled error:", err);
        return error(500, "Something went wrong. Please try again later.");
    }
}