import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch, ApiError } from "../lib/api";
import type { Profile } from "../lib/types";
import { BUDGETS, CUISINES, DIETARY } from "../lib/options";
import { getBrowserLocation } from "../lib/location";

interface Props {
  /** Leave the page. `saved` is true after a successful save. */
  onDone: (saved?: boolean) => void;
}

type Taste = "Like" | "Dislike";

// What the form holds. Field names match the API's, so its error messages
// (keyed by field) land next to the right input.
interface Form {
  locationText: string;
  latitude?: number;
  longitude?: number;
  partySize: number;
  budgetLevel?: number;
  tastes: Record<string, Taste>;
  dietaryRestrictions: string[];
}

const EMPTY: Form = { locationText: "", partySize: 2, tastes: {}, dietaryRestrictions: [] };
const CURRENT_LOCATION = "Current Location";
const MAX_PARTY = 20;

const CHECK_NOTE: Record<(typeof DIETARY)[number]["check"], string> = {
  checked: "Checked with Google data",
  partly: "Only spots that specialize in it",
  "best-effort": "Best effort, not verified",
};

function fromProfile(p: Profile): Form {
  return {
    locationText: p.locationText,
    latitude: p.latitude,
    longitude: p.longitude,
    partySize: p.partySize,
    budgetLevel: p.budgetLevel,
    tastes: Object.fromEntries(p.cuisinePreferences.map((c) => [c.cuisineType, c.preferenceType])),
    dietaryRestrictions: p.dietaryRestrictions,
  };
}

function toBody(f: Form) {
  return {
    locationText: f.locationText.trim(),
    latitude: f.latitude,
    longitude: f.longitude,
    partySize: f.partySize,
    budgetLevel: f.budgetLevel,
    cuisinePreferences: Object.entries(f.tastes).map(([cuisineType, preferenceType]) => ({ cuisineType, preferenceType })),
    dietaryRestrictions: f.dietaryRestrictions,
  };
}

// The same rules the API checks (UC-03), so mistakes show before a round trip.
function validate(f: Form): Record<string, string> {
  const errors: Record<string, string> = {};
  const loc = f.locationText.trim();
  if (!loc) errors.locationText = "Enter a city or ZIP code, or use your current location.";
  else if (loc.length > 200) errors.locationText = "Keep the location under 200 characters.";
  if (!Number.isInteger(f.partySize) || f.partySize < 1 || f.partySize > MAX_PARTY) {
    errors.partySize = `Party size must be a whole number from 1 to ${MAX_PARTY}.`;
  }
  return errors;
}

// Neutral → Like → Avoid → neutral.
function nextTaste(t: Taste | undefined): Taste | undefined {
  if (!t) return "Like";
  if (t === "Like") return "Dislike";
  return undefined;
}

// UC-03 Manage Preference Profile: location, party size, budget, cuisines, dietary needs.
export function PreferencesPage({ onDone }: Props) {
  const [loaded, setLoaded] = useState<Form | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiFetch<Profile>("/profile")
      .then((p) => {
        if (cancelled) return;
        const f = fromProfile(p);
        setLoaded(f);
        setForm(f);
        setLastUpdated(p.lastUpdated);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.code === "PROFILE_NOT_FOUND") {
          setIsNew(true);
          setLoaded(EMPTY);
        } else {
          setLoadError(err instanceof ApiError ? err.message : "We couldn't load your preferences.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = useMemo(() => loaded !== null && JSON.stringify(toBody(form)) !== JSON.stringify(toBody(loaded)), [form, loaded]);

  function update(patch: Partial<Form>, clear: string[] = []) {
    setForm((f) => ({ ...f, ...patch }));
    if (clear.length) {
      setErrors((e) => {
        const next = { ...e };
        clear.forEach((k) => delete next[k]);
        return next;
      });
    }
    setSaveError("");
  }

  async function useCurrentLocation() {
    setLocating(true);
    const where = await getBrowserLocation();
    setLocating(false);
    if (where) {
      update({ locationText: CURRENT_LOCATION, ...where }, ["locationText", "latitude", "longitude"]);
    } else {
      setErrors((e) => ({ ...e, locationText: "Your browser didn't share a location. Type a city or ZIP code instead." }));
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(`pref-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await apiFetch<Profile>("/profile", { method: "PUT", body: JSON.stringify(toBody(form)) });
      onDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        // Coordinates belong to the location field on screen.
        const { latitude, longitude, ...rest } = err.fields;
        const mapped = { ...rest, ...(latitude || longitude ? { locationText: latitude ?? longitude } : {}) };
        setErrors(mapped);
        setSaveError("Please fix the highlighted fields.");
      } else {
        setSaveError(err instanceof ApiError ? err.message : "We couldn't save your preferences. Please try again.");
      }
      setSaving(false);
    }
  }

  if (loadError) {
    return (
      <main className="page prefs-page">
        <p className="error-text">{loadError}</p>
        <button type="button" className="btn btn-ghost" onClick={() => onDone()}>
          Back to restaurants
        </button>
      </main>
    );
  }

  if (!loaded) {
    return (
      <main className="page prefs-page">
        <p className="muted">Loading your preferences…</p>
      </main>
    );
  }

  const usingGps = form.locationText === CURRENT_LOCATION && form.latitude !== undefined;
  const liked = CUISINES.filter((c) => form.tastes[c] === "Like");
  const avoided = CUISINES.filter((c) => form.tastes[c] === "Dislike");
  const shownCuisines = CUISINES.filter((c) => c.toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <main className="page prefs-page">
      <header className="prefs-head">
        <p className="eyebrow">{isNew ? "Welcome to Dibs" : "Your table"}</p>
        <h1>{isNew ? "Set up your preferences" : "My preferences"}</h1>
        <p className="muted">
          Dibs ranks restaurants with these. A search on the home page can change them for one search without saving.
        </p>
        {lastUpdated && (
          <p className="prefs-updated">
            Last saved {new Date(lastUpdated).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}
          </p>
        )}
      </header>

      <form className="prefs" onSubmit={save} noValidate>
        {/* 1. Where and who */}
        <section className="prefs-section" aria-labelledby="sec-where">
          <div className="prefs-label">
            <span className="prefs-num">01</span>
            <h2 id="sec-where">Where &amp; who</h2>
            <p className="muted">Required: a location and your usual party size.</p>
          </div>

          <div className="prefs-body">
            <div className={`field${errors.locationText ? " field-bad" : ""}`}>
              <label htmlFor="pref-locationText">Location</label>
              <div className="loc-row">
                <input
                  id="pref-locationText"
                  value={usingGps ? "" : form.locationText}
                  placeholder={usingGps ? "Using your current location" : "City or ZIP code, e.g. Denver, CO"}
                  onChange={(e) =>
                    update({ locationText: e.target.value, latitude: undefined, longitude: undefined }, ["locationText"])
                  }
                  aria-invalid={!!errors.locationText}
                  aria-describedby={errors.locationText ? "err-locationText" : undefined}
                  autoComplete="address-level2"
                />
                <button
                  type="button"
                  className={`btn btn-ghost loc-gps${usingGps ? " is-on" : ""}`}
                  onClick={useCurrentLocation}
                  disabled={locating}
                  aria-pressed={usingGps}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  {locating ? "Finding you…" : usingGps ? "Current location" : "Use my location"}
                </button>
              </div>
              {errors.locationText && (
                <p className="field-error" id="err-locationText">
                  {errors.locationText}
                </p>
              )}
            </div>

            <div className={`field${errors.partySize ? " field-bad" : ""}`}>
              <label htmlFor="pref-partySize">Party size</label>
              <div className="stepper">
                <button
                  type="button"
                  aria-label="One fewer person"
                  onClick={() => update({ partySize: Math.max(1, form.partySize - 1) }, ["partySize"])}
                  disabled={form.partySize <= 1}
                >
                  −
                </button>
                <input
                  id="pref-partySize"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_PARTY}
                  value={Number.isNaN(form.partySize) ? "" : form.partySize}
                  onChange={(e) => update({ partySize: e.target.valueAsNumber }, ["partySize"])}
                  aria-invalid={!!errors.partySize}
                  aria-describedby={errors.partySize ? "err-partySize" : undefined}
                />
                <button
                  type="button"
                  aria-label="One more person"
                  onClick={() => update({ partySize: Math.min(MAX_PARTY, (form.partySize || 0) + 1) }, ["partySize"])}
                  disabled={form.partySize >= MAX_PARTY}
                >
                  +
                </button>
                <span className="stepper-unit">{form.partySize === 1 ? "person" : "people"}</span>
              </div>
              {errors.partySize && (
                <p className="field-error" id="err-partySize">
                  {errors.partySize}
                </p>
              )}
            </div>

            <fieldset className={`field${errors.budgetLevel ? " field-bad" : ""}`}>
              <legend>Most you'd spend</legend>
              <div className="segments" role="radiogroup" aria-label="Most you'd spend">
                <button
                  type="button"
                  role="radio"
                  aria-checked={form.budgetLevel === undefined}
                  onClick={() => update({ budgetLevel: undefined }, ["budgetLevel"])}
                >
                  <strong>Any</strong>
                  <small>No limit</small>
                </button>
                {BUDGETS.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    role="radio"
                    aria-checked={form.budgetLevel === b.value}
                    onClick={() => update({ budgetLevel: b.value }, ["budgetLevel"])}
                  >
                    <strong>{b.label}</strong>
                    <small>{b.hint}</small>
                  </button>
                ))}
              </div>
              {errors.budgetLevel && <p className="field-error">{errors.budgetLevel}</p>}
            </fieldset>
          </div>
        </section>

        {/* 2. Cuisines */}
        <section className="prefs-section" aria-labelledby="sec-cuisines">
          <div className="prefs-label">
            <span className="prefs-num">02</span>
            <h2 id="sec-cuisines">Cuisines</h2>
            <p className="muted">Tap once to like, twice to avoid, a third time to clear. Avoided cuisines never show up.</p>
          </div>

          <div className="prefs-body">
            <div className="taste-summary" aria-live="polite">
              <p>
                <span className="taste-key taste-key-like" aria-hidden="true" /> Liked:{" "}
                <strong>{liked.length ? liked.join(", ") : "none yet"}</strong>
              </p>
              <p>
                <span className="taste-key taste-key-avoid" aria-hidden="true" /> Avoiding:{" "}
                <strong>{avoided.length ? avoided.join(", ") : "nothing"}</strong>
              </p>
            </div>

            <input
              className="taste-filter"
              type="search"
              placeholder={`Find a cuisine (${CUISINES.length})`}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Find a cuisine"
            />

            <ul className="chips" aria-label="Cuisines">
              {shownCuisines.map((c) => {
                const t = form.tastes[c];
                const label = t === "Like" ? "liked" : t === "Dislike" ? "avoided" : "no preference";
                return (
                  <li key={c}>
                    <button
                      type="button"
                      className={`chip${t === "Like" ? " chip-like" : t === "Dislike" ? " chip-avoid" : ""}`}
                      aria-label={`${c}, ${label}`}
                      onClick={() => {
                        const next = { ...form.tastes };
                        const n = nextTaste(t);
                        if (n) next[c] = n;
                        else delete next[c];
                        update({ tastes: next }, ["cuisinePreferences"]);
                      }}
                    >
                      {t === "Like" && <span aria-hidden="true">♥</span>}
                      {t === "Dislike" && <span aria-hidden="true">✕</span>}
                      {c}
                    </button>
                  </li>
                );
              })}
              {shownCuisines.length === 0 && <li className="muted">No cuisine matches “{filter}”.</li>}
            </ul>
            {errors.cuisinePreferences && <p className="field-error">{errors.cuisinePreferences}</p>}
          </div>
        </section>

        {/* 3. Dietary */}
        <section className="prefs-section" aria-labelledby="sec-diet">
          <div className="prefs-label">
            <span className="prefs-num">03</span>
            <h2 id="sec-diet">Dietary needs</h2>
            <p className="muted">
              Google only confirms vegetarian. The rest help us search and rank, but Dibs can't promise them.
            </p>
          </div>

          <div className="prefs-body">
            <ul className="diet">
              {DIETARY.map((d) => {
                const on = form.dietaryRestrictions.includes(d.value);
                return (
                  <li key={d.value}>
                    <button
                      type="button"
                      className={`diet-item${on ? " is-on" : ""}`}
                      aria-pressed={on}
                      onClick={() =>
                        update(
                          {
                            dietaryRestrictions: on
                              ? form.dietaryRestrictions.filter((x) => x !== d.value)
                              : [...form.dietaryRestrictions, d.value],
                          },
                          ["dietaryRestrictions"],
                        )
                      }
                    >
                      <span className="diet-box" aria-hidden="true">
                        {on ? "✓" : ""}
                      </span>
                      <span className="diet-text">
                        <strong>{d.value}</strong>
                        <small className={`diet-check diet-${d.check}`}>{CHECK_NOTE[d.check]}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {errors.dietaryRestrictions && <p className="field-error">{errors.dietaryRestrictions}</p>}
            <p className="allergy">
              Dibs can't guarantee a restaurant is safe for food allergies. Always check with the restaurant.
            </p>
          </div>
        </section>

        <div className="savebar">
          <p className={saveError ? "error-text" : "muted"} role="status">
            {saveError || (isNew ? "Not saved yet." : dirty ? "You have unsaved changes." : "Everything's saved.")}
          </p>
          <div className="savebar-actions">
            <button type="button" className="btn btn-ghost" onClick={() => onDone()} disabled={saving}>
              {isNew ? "Not now" : "Cancel"}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || (!dirty && !isNew)}>
              {saving ? "Saving…" : isNew ? "Save and see my picks" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
