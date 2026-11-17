import type {APIGatewayProxyEvent, APIGatewayProxyResult} from "aws-lambda";
import {BatchWriteCommand, DeleteCommand} from "@aws-sdk/lib-dynamodb";
import type { BatchWriteWriteRequest} from "@aws-sdk/lib-dynamodb";
import {db, PROFILES_TABLE, SAVED_TABLE} from "../lib/db";
import {getConsumerId} from "../lib/auth";
import {json} from "../lib/response";
import {listSaved} from "./saved";
import {resolve} from "path/win32";

const BATCH_LIMIT = 25;
const MAX_ATTEMPTS = 3;

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function deleteAllSaved(consumerId: string): Promise<void> {
    const saved = await listSaved(consumerId);

    for(let i = 0; i < saved.length; i += BATCH_LIMIT) {
        let requests: BatchWriteWriteRequest[] = saved.slice(i, i + BATCH_LIMIT).map((s) => ({DeleteRequest: {Key: {consumerId, placeId: s.placeId}}}));

        for(let attempt = 1; requests.length > 0; attempt++) {
            if(attempt > MAX_ATTEMPTS){
                throw new Error("Could not delete all saved restaurants");
            }
            const result = await db.send(new BatchWriteCommand({
                RequestItems: {[SAVED_TABLE]: requests}
            }));
            requests = result.UnprocessedItems?.[SAVED_TABLE] ?? [];
            if(requests.length > 0) await sleep(100*attempt);
        }
    }
}

export async function deleteAccount(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    const consumerId = getConsumerId(event);
    await deleteAllSaved(consumerId);
    await db.send(new DeleteCommand({
        TableName: PROFILES_TABLE,
        Key: {consumerId}
    }));
    return json(200, {deleted: true});
}