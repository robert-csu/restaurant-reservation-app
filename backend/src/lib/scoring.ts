import type {Restaurant} from "./google";
import type {Profile} from "../routes/profile";
import {CUISINE_TYPES} from "./preferences";

const WEIGHTS = {cuisine: 0.4, dietary: 0.3, rating: 0.2};

export interface Recommendation{
    rank: number;
    matchScore: number;
    restaurant: Restaurant;
}

export function cuisineTypes(preferences: Profile["cuisinePreferences"], kind: "Like" | "Dislike"): Set<string> {
    return new Set(preferences.filter((pref) => pref.preferenceType === kind).map((pref) => CUISINE_TYPES[pref.cuisineType]).filter(Boolean));
}

function dietaryGrade(restriction: string, restaurant: Restaurant): number | null {
    const hasType = (t: string) => restaurant.primaryType === t || restaurant.types.includes(t);

    switch(restriction) {
        case "Vegetarian":
            if(hasType("vegetarian_restaurant") || hasType("vegan_restaurant")) return 1;
            if(restaurant.servesVegetarianFood === true) return 1;
            if(restaurant.servesVegetarianFood === false) return 0;
            return 0.5;
        case "Vegan":
            if(hasType("vegan_restaurant")) return 1;
            if(restaurant.servesVegetarianFood === false) return 0;
            return 0.5;
        case "Halal":
            return (hasType("halal_restaurant")) ? 1 : 0.5;
        default:
            return null;
    }
}

export function scoreRestaurant(restaurant: Restaurant, likedTypes: Set<string>, restrictions: string[]): number {
    let total = 0;
    let weights = 0;

    if(likedTypes.size > 0){
        const match = (restaurant.primaryType !== null && likedTypes.has(restaurant.primaryType)) || restaurant.types.some((t) => likedTypes.has(t));
        total += WEIGHTS.cuisine * (match ? 1 : 0);
        weights += WEIGHTS.cuisine;
    }

    const grades = restrictions.map((d) => dietaryGrade(d, restaurant)).filter((g): g is number => g!== null);
    if(grades.length > 0){
        const average = grades.reduce((sum, grade) => sum + grade, 0) / grades.length;
        total += WEIGHTS.dietary * average;
        weights += WEIGHTS.dietary;
    }

    const ratingGrade = restaurant.rating === null ? 0.5 : Math.min(1, Math.max(0, (restaurant.rating - 3) / 2));
    total += WEIGHTS.rating * ratingGrade;
    weights += WEIGHTS.rating;

    return Math.round((total / weights) * 100) / 100;
}

export function buildSections(scored: {matchScore: number; restaurant: Restaurant}[]): {withReservation: Recommendation[]; withoutReservation: Recommendation[]} {
    const byScore = (a: typeof scored[number], b: typeof scored[number]) => b.matchScore - a.matchScore || (b.restaurant.rating ?? 0) - (a.restaurant.rating ?? 0);
    const ranked = (list: typeof scored): Recommendation[] => [...list].sort(byScore).map((s,i) => ({rank: i+1, ...s}));

    return {
        withReservation: ranked(scored.filter((s) => s.restaurant.reservable === true)),
        withoutReservation: ranked(scored.filter((s) => s.restaurant.reservable !== true)),
    };
}


