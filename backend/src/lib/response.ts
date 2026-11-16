import type {APIGatewayProxyResult} from "aws-lambda";

const CORS_HEADER = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,PUT,DELETE,OPTIONS",
};

export function json(statusCode: number, data: unknown): APIGatewayProxyResult {
    return {
        statusCode,
        headers: {...CORS_HEADER, "Content-Type": "application/json"},
        body: JSON.stringify(data),
    };
}

export function error(statusCode: number, message: string, fields?: Record<string, string>): APIGatewayProxyResult {
    return json(statusCode, {message, fields});
}