import { createContext, useContext } from "react";

// Favorites and hidden restaurants (UC-08, UC-09, UC-10). The API stores only the
// place ID, the status and the date (Google's terms); names and details are fetched fresh.

export type SavedStatus = "FAVORITE" | "HIDDEN";

export interface SavedItem {
  placeId: string;
  status: SavedStatus;
  dateSaved: string;
}

export interface SavedContextValue {
  /** Newest first. */
  items: SavedItem[];
  /** False until the list has loaded once. */
  loaded: boolean;
  loadError: string;
  statusOf: (placeId: string) => SavedStatus | null;
  /** Save, hide, or (null) remove. Updates the screen right away; undone if the API fails. */
  setStatus: (placeId: string, status: SavedStatus | null, name?: string) => void;
}

export const SavedContext = createContext<SavedContextValue | null>(null);

export function useSaved(): SavedContextValue {
  const value = useContext(SavedContext);
  if (!value) throw new Error("useSaved must be used inside <SavedProvider>");
  return value;
}
