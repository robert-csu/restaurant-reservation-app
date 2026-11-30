// Cuisine name shown in the app → Google place type (Places API (New), Table A).
// Each type must match Google's list exactly: it's sent as includedType, and Google
// rejects the whole search if a type is unknown.
export const CUISINE_TYPES: Record<string, string> = {
    "Afghan": "afghani_restaurant",
    "African": "african_restaurant",
    "American": "american_restaurant",
    "Argentinian": "argentinian_restaurant",
    "Barbecue": "barbecue_restaurant",
    "Brazilian": "brazilian_restaurant",
    "Breakfast": "breakfast_restaurant",
    "Brunch": "brunch_restaurant",
    "Burgers": "hamburger_restaurant",
    "Cajun": "cajun_restaurant",
    "Caribbean": "caribbean_restaurant",
    "Chinese": "chinese_restaurant",
    "Cuban": "cuban_restaurant",
    "Dim Sum": "dim_sum_restaurant",
    "Diner": "diner",
    "Ethiopian": "ethiopian_restaurant",
    "Filipino": "filipino_restaurant",
    "Fine Dining": "fine_dining_restaurant",
    "French": "french_restaurant",
    "Gastropub": "gastropub",
    "German": "german_restaurant",
    "Greek": "greek_restaurant",
    "Hawaiian": "hawaiian_restaurant",
    "Hot Pot": "hot_pot_restaurant",
    "Indian": "indian_restaurant",
    "Indonesian": "indonesian_restaurant",
    "Italian": "italian_restaurant",
    "Japanese": "japanese_restaurant",
    "Korean": "korean_restaurant",
    "Korean BBQ": "korean_barbecue_restaurant",
    "Latin American": "latin_american_restaurant",
    "Lebanese": "lebanese_restaurant",
    "Mediterranean": "mediterranean_restaurant",
    "Mexican": "mexican_restaurant",
    "Middle Eastern": "middle_eastern_restaurant",
    "Moroccan": "moroccan_restaurant",
    "Pakistani": "pakistani_restaurant",
    "Persian": "persian_restaurant",
    "Peruvian": "peruvian_restaurant",
    "Pizza": "pizza_restaurant",
    "Ramen": "ramen_restaurant",
    "Seafood": "seafood_restaurant",
    "Soul Food": "soul_food_restaurant",
    "Spanish": "spanish_restaurant",
    "Steakhouse": "steak_house",
    "Sushi": "sushi_restaurant",
    "Tacos": "taco_restaurant",
    "Taiwanese": "taiwanese_restaurant",
    "Tapas": "tapas_restaurant",
    "Tex-Mex": "tex_mex_restaurant",
    "Thai": "thai_restaurant",
    "Turkish": "turkish_restaurant",
    "Vietnamese": "vietnamese_restaurant",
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