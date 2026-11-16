import type { APIGatewayProxyEvent } from "aws-lambda";

export function getConsumerId(event: APIGatewayProxyEvent): string {
    const sub = event.requestContext.authorizer?.claims?.sub;
    if(typeof sub !== "string" || sub === "") {
        throw new Error("Missing sub claim on authorized request");
    }
    return sub;
}