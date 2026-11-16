import {DynamoDBClient} from "@aws-sdk/client-dynamodb";
import {DynamoDBDocumentClient} from "@aws-sdk/lib-dynamodb";

function requireEnv(name: string): string {
    const value  = process.env[name];
    if(!value) {
        throw new Error(`Missing environment variable: ${name}`);
    }
    return value;
}

export const PROFILES_TABLE = requireEnv("PROFILES_TABLE");
export const SAVED_TABLE = requireEnv("SAVED_TABLE");

export const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: {removeUndefinedValues: true},
});