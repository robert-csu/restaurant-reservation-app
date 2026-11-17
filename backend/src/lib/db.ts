import {DynamoDBClient} from "@aws-sdk/client-dynamodb";
import {DynamoDBDocumentClient} from "@aws-sdk/lib-dynamodb";
import {requireEnv} from "../lib/env";

export const PROFILES_TABLE = requireEnv("PROFILES_TABLE");
export const SAVED_TABLE = requireEnv("SAVED_TABLE");

export const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: {removeUndefinedValues: true},
});