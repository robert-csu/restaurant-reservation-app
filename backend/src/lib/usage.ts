import {GetCommand, UpdateCommand} from "@aws-sdk/lib-dynamodb";
import {ConditionalCheckFailedException} from "@aws-sdk/client-dynamodb";
import {db, PROFILES_TABLE} from "./db";

// Spending guard. Before every Google call we add to a counter in DynamoDB, and once a
// counter reaches its limit we stop making that call until the counter starts over.
// Every counter is per month and shared by all users of the app. Google's free amount
// is 1,000 a month for each of these request types.
//
// Periods follow Pacific time, the same clock Google's billing uses.
// The counters live in the Profiles table under a reserved key ("__usage#2026-11").
// That key can never match a real user: user keys are Cognito IDs.
// They're stored there because the Lambda's IAM policy only allows these two tables.

export type UsageKind = "searches" | "details" | "photos";

function limitFromEnv(name: string, fallback: number): number {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value >= 0 ? value : fallback;
}

const LIMITS: Record<UsageKind, number> = {
    searches: limitFromEnv("MONTHLY_SEARCH_LIMIT", 900),
    details: limitFromEnv("MONTHLY_DETAILS_LIMIT", 900),
    photos: limitFromEnv("MONTHLY_PHOTO_LIMIT", 1000),
};

// Today's date in Pacific time, as "YYYY-MM-DD".
function pacificDate(now = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {timeZone: "America/Los_Angeles"}).format(now);
}

// One counter item per month ("__usage#2026-11"), so the counts start over each month.
function usageKey(_kind: UsageKind): string {
    return `__usage#${pacificDate().slice(0, 7)}`;
}

// Adds `count` to the counter only if the total stays within the limit.
// The check and the add are one DynamoDB write, so two requests at the same
// moment can't both slip past the limit.
async function tryAdd(kind: UsageKind, count: number): Promise<boolean> {
    try {
        await db.send(new UpdateCommand({
            TableName: PROFILES_TABLE,
            Key: {consumerId: usageKey(kind)},
            UpdateExpression: "ADD #k :n",
            ConditionExpression: "attribute_not_exists(#k) OR #k <= :max",
            ExpressionAttributeNames: {"#k": kind},
            ExpressionAttributeValues: {":n": count, ":max": LIMITS[kind] - count},
        }));
        return true;
    }
    catch(err) {
        if(!(err instanceof ConditionalCheckFailedException)) {
            // When unsure, don't spend.
            console.error(`Usage counter failed for ${kind}: ${(err as Error).name}`);
        }
        return false;
    }
}

// Reserves one request (a search or a details call). False means the limit is reached.
export async function reserveUsage(kind: UsageKind): Promise<boolean> {
    const ok = LIMITS[kind] >= 1 && (await tryAdd(kind, 1));
    if(!ok) console.error(`Usage limit reached or unavailable for ${kind}`);
    return ok;
}

// Reserves up to `wanted` requests and returns how many it got (0..wanted).
// Near the limit it hands out whatever is left, so a list gets some photos, not none.
export async function reserveUpTo(kind: UsageKind, wanted: number): Promise<number> {
    if(wanted <= 0) return 0;
    if(wanted <= LIMITS[kind] && (await tryAdd(kind, wanted))) return wanted;

    try {
        const current = await db.send(new GetCommand({
            TableName: PROFILES_TABLE,
            Key: {consumerId: usageKey(kind)},
            ProjectionExpression: "#k",
            ExpressionAttributeNames: {"#k": kind},
        }));
        const used = Number(current.Item?.[kind] ?? 0);
        const left = Math.min(wanted, LIMITS[kind] - used);
        if(left > 0 && (await tryAdd(kind, left))) return left;
    }
    catch(err) {
        console.error(`Usage counter failed for ${kind}: ${(err as Error).name}`);
        return 0;
    }
    console.error(`Monthly ${kind} limit reached (${LIMITS[kind]})`);
    return 0;
}
