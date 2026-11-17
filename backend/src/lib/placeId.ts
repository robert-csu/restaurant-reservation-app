const PLACE_ID_PATTERN = /^[A-Za-z0-9_-]{10,300}$/;

export function isPlaceId(value: unknown): value is string {
    return typeof value === "string" && PLACE_ID_PATTERN.test(value);
}