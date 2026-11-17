import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {QueryCommand, PutCommand, DeleteCommand} from "@aws-sdk/lib-dynamodb";
import {db, SAVED_TABLE} from "../lib/db";
import {getConsumerId} from "../lib/auth";
import {isPlaceId} from "../lib/placeId";
import {json, error} from "../lib/response";

export type SavedStatus = "FAVORITE" | "HIDDEN";

export interface SavedRestaurant {
    placeId: string;
    status: SavedStatus;
    dateSaved: string;
}

function isSavedStatus(value: unknown): value is SavedStatus {
    return value === "FAVORITE" || value === "HIDDEN";
}

export async function listSaved(consumerId: string): Promise<SavedRestaurant[]> {
    const result = await db.send(new QueryCommand({
        TableName: SAVED_TABLE,
        KeyConditionExpression: "consumerId = :consumerId",
        ExpressionAttributeValues: {":consumerId": consumerId},
        ProjectionExpression: "placeId, #status, dateSaved",
        ExpressionAttributeNames: {"#status": "status"}
    }));

    return (result.Items ?? []) as SavedRestaurant[];
}

// GET /saved
export async function getSaved(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult>{
    const consumerId = getConsumerId(event);

    const status = event.queryStringParameters?.status;
    if(status !== undefined && !isSavedStatus(status)) {
        return error(400, "Please fix the highlighted fields.", {status: "Status must be either 'FAVORITE' or 'HIDDEN'"});
    }

    const items = await listSaved(consumerId);
    const filtered = status ? items.filter((item) => item.status === status) : items;
    filtered.sort((a, b) => b.dateSaved.localeCompare(a.dateSaved));

    return json(200, {restaurants: filtered});
}

// PUT /saved/{placeId}
// body: {status: "FAVORITE" | "HIDDEN"}
export async function putSaved(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult>{
    const consumerId = getConsumerId(event);

    const placeId = event.pathParameters?.placeId;
    if(!isPlaceId(placeId)) {
        return error(400, "That restaurant ID is not valid.");
    }

    let body: unknown;
    try{
        body = JSON.parse(event.body ?? "");
    }
    catch{
        return error(400, "Request body must be valid JSON.");
    }

    const status = (body as {status?: unknown} | null)?.status;
    if(!isSavedStatus(status)) {
        return error(400, "Please fix the highlighted fields.", {status: "Status must be either 'FAVORITE' or 'HIDDEN'"});
    }

    // Proceed with saving the restaurant
    const item: SavedRestaurant = {
        placeId,
        status,
        dateSaved: new Date().toISOString()
    };

    await db.send(new PutCommand({
        TableName: SAVED_TABLE,
        Item: {consumerId, ...item}
    }));

    return json(200, item);
}

// DELETE /saved/{placeId}
export async function deleteSaved(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    const consumerId = getConsumerId(event);

    const placeId = event.pathParameters?.placeId;
    if(!isPlaceId(placeId)) {
        return error(400, "That restaurant ID is not valid.");
    }

    await db.send(new DeleteCommand({
        TableName: SAVED_TABLE,
        Key: {consumerId, placeId}
    }));

    return json(200, {placeId, removed: true});
}