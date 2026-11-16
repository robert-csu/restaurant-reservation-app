export const CUISINE_TYPES: Record<string, string> = {
    American: "american_restaurant",
    Barbecue: "barbecue_restaurant",
    Chinese: "chinese_restaurant",
    French: "french_restaurant",
    Greek: "greek_restaurant",
    Indian: "indian_restaurant",
    Italian: "italian_restaurant",
    Japanese: "japanese_restaurant",
    Korean: "korean_restaurant",
    Mediterranean: "mediterranean_restaurant",
    Mexican: "mexican_restaurant",
    Pizza: "pizza_restaurant",
    Seafood: "seafood_restaurant",
    Steakhouse: "steak_house",
    Sushi: "sushi_restaurant",
    Thai: "thai_restaurant",
    Vietnamese: "vietnamese_restaurant",
};

export const DIETARY_RESTRICTIONS = [
    "Vegetarian",
    "Vegan",
    "Gluten-Free",
    "Halal",
    "Kosher",
    "Dairy-Free"
];

export function isCuisine(value: unknown): value is string {
    return typeof value === "string" && Object.hasOwn(CUISINE_TYPES, value);
}

export function isDietaryRestriction(value: unknown): value is string {
    return typeof value === "string" && DIETARY_RESTRICTIONS.includes(value);
}