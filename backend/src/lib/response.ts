import type {APIGatewayProxyResult} from "aws-lambda";

// Websites allowed to call the API from a browser, from the Lambda env var
// ALLOWED_ORIGINS (comma-separated), e.g.
// "https://robert-csu.github.io,http://localhost:5173".
// If it isn't set, any origin is allowed ("*") so local testing keeps working.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter((o) => o !== "");

// The Origin header of the request being handled. A Lambda instance handles one
// request at a time, so a module-level variable is safe here.
let requestOrigin: string | undefined;

export function setRequestOrigin(origin: string | undefined): void {
    requestOrigin = origin;
}

function allowOrigin(): string {
    if(ALLOWED_ORIGINS.length === 0) return "*";
    // Echo the caller's origin only if it's on the list; otherwise answer with the
    // first allowed origin, which makes the browser block the response.
    return requestOrigin && ALLOWED_ORIGINS.includes(requestOrigin) ? requestOrigin : ALLOWED_ORIGINS[0];
}

export function json(statusCode: number, data: unknown): APIGatewayProxyResult {
    return {
        statusCode,
        headers: {
            "Access-Control-Allow-Origin": allowOrigin(),
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,PUT,DELETE,OPTIONS",
            // The answer depends on the Origin header, so caches must keep them apart.
            "Vary": "Origin",
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    };
}

export function error(statusCode: number, message: string, fields?: Record<string, string>): APIGatewayProxyResult {
    return json(statusCode, {message, fields});
}
