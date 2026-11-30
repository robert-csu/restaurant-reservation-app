import { useState } from "react";
import type { FormEvent } from "react";
import { BUDGETS, CUISINES, priceLabel } from "../lib/options";
import type { SearchOverrides } from "../lib/types";

interface Props {
  onSearch: (overrides: SearchOverrides) => void;
  busy: boolean;
  /** What the current results used, so untouched fields read correctly ("up to $$$"). */
  current: { location: string | null; budgetLevel: number | null };
}

// Custom search (UC-05), written as a sentence: "Show me Italian in Denver up to $$$".
// Fields left alone fall back to the saved profile; the profile itself never changes.
export function SearchBar({ onSearch, busy, current }: Props) {
  const [location, setLocation] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [budget, setBudget] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const overrides: SearchOverrides = {};
    if (location.trim()) overrides.location = location.trim();
    if (cuisine) overrides.cuisine = cuisine;
    if (budget) overrides.budgetLevel = Number(budget);
    onSearch(overrides);
  }

  const currentLocation =
    current.location && current.location.toLowerCase() !== "current location" ? current.location : "my area";

  return (
    <form className="ask" role="search" onSubmit={submit}>
      <span>Show me</span>
      <select id="search-cuisine" aria-label="Cuisine" className="ask-fill" value={cuisine} onChange={(e) => setCuisine(e.target.value)}>
        <option value="">anything</option>
        {CUISINES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <span>in</span>
      <input
        id="search-location"
        aria-label="City or ZIP code"
        className="ask-fill ask-where"
        type="text"
        placeholder={currentLocation}
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        maxLength={200}
      />
      <span>up to</span>
      <select id="search-budget" aria-label="Budget" className="ask-fill" value={budget} onChange={(e) => setBudget(e.target.value)}>
        <option value="">{priceLabel(current.budgetLevel) ?? "any price"}</option>
        {BUDGETS.map((b) => (
          <option key={b.value} value={b.value}>
            {b.label}
          </option>
        ))}
      </select>
      <button type="submit" className="btn btn-primary ask-go" disabled={busy}>
        {busy ? "Searching…" : "Search"}
      </button>
    </form>
  );
}
