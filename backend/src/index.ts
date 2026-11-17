import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import {error} from "./lib/response";
import {getProfile, putProfile} from "./routes/profile";
import {getSaved, putSaved, deleteSaved} from "./routes/saved";

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    try{
        const route = `${event.httpMethod} ${event.resource}`;
        switch(route){
            case "GET /profile":
                return await getProfile(event);
            case "PUT /profile":
                return await putProfile(event);
            case "GET /recommendations":
            case "GET /restaurants/{placeId}":
            case "GET /saved":
                return await getSaved(event);
            case "PUT /saved/{placeId}":
                return await putSaved(event);
            case "DELETE /saved/{placeId}":
                return await deleteSaved(event);
            case "DELETE /account":
                return error(501, "Not implemented yet.");
            default:
                return error(404, "Route not found.");
        }
    }
    catch (err){
        console.error("Unhandled error:", err);
        return error(500, "Internal server error.");
    }
}