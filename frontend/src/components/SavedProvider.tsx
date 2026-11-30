import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { apiFetch, ApiError } from "../lib/api";
import { SavedContext } from "../lib/saved";
import type { SavedItem, SavedStatus } from "../lib/saved";

type Toast = { id: number; text: string; undo?: () => void; error?: boolean };

const TOAST_MS = 5000;

function toastText(status: SavedStatus | null, before: SavedStatus | null, name: string): string {
  if (status === "FAVORITE") return `Saved ${name} to favorites.`;
  if (status === "HIDDEN") return `Hid ${name}. It won't show up in your picks.`;
  if (before === "HIDDEN") return `${name} can show up in your picks again.`;
  return `Removed ${name} from favorites.`;
}

// Loads the user's saved list once, shares it with every page, and shows a small
// message with Undo after each change.
export function SavedProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  // Latest list, for reading the "before" state inside callbacks.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ restaurants: SavedItem[] }>("/saved")
      .then((res) => {
        if (!cancelled) setItems(res.restaurants);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : "We couldn't load your saved restaurants.");
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const showToast = useCallback((t: Omit<Toast, "id">) => {
    window.clearTimeout(toastTimer.current);
    setToast({ ...t, id: Date.now() });
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const statusOf = useCallback((placeId: string) => items.find((i) => i.placeId === placeId)?.status ?? null, [items]);

  // Puts one place's entry into the list (or takes it out), newest first.
  const apply = useCallback((placeId: string, entry: SavedItem | null) => {
    setItems((list) => {
      const rest = list.filter((i) => i.placeId !== placeId);
      return entry ? [entry, ...rest] : rest;
    });
  }, []);

  const send = useCallback(
    async (placeId: string, status: SavedStatus | null) => {
      const path = `/saved/${encodeURIComponent(placeId)}`;
      if (status) await apiFetch(path, { method: "PUT", body: JSON.stringify({ status }) });
      else await apiFetch(path, { method: "DELETE" });
    },
    [],
  );

  const setStatus = useCallback(
    (placeId: string, status: SavedStatus | null, name = "this restaurant") => {
      const before = itemsRef.current.find((i) => i.placeId === placeId) ?? null;
      if ((before?.status ?? null) === status) return;

      apply(placeId, status ? { placeId, status, dateSaved: new Date().toISOString() } : null);

      send(placeId, status)
        .then(() => {
          showToast({
            text: toastText(status, before?.status ?? null, name),
            undo: () => {
              apply(placeId, before);
              setToast(null);
              send(placeId, before?.status ?? null).catch(() => {
                apply(placeId, status ? { placeId, status, dateSaved: new Date().toISOString() } : null);
                showToast({ text: "We couldn't undo that. Please try again.", error: true });
              });
            },
          });
        })
        .catch((err) => {
          apply(placeId, before);
          showToast({
            text: err instanceof ApiError ? err.message : "We couldn't save that change. Please try again.",
            error: true,
          });
        });
    },
    [apply, send, showToast],
  );

  const value = useMemo(() => ({ items, loaded, loadError, statusOf, setStatus }), [items, loaded, loadError, statusOf, setStatus]);

  return (
    <SavedContext.Provider value={value}>
      {children}
      {toast && (
        <div key={toast.id} className={`toast${toast.error ? " toast-error" : ""}`} role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button type="button" className="toast-undo" onClick={toast.undo}>
              Undo
            </button>
          )}
          <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => setToast(null)}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </SavedContext.Provider>
  );
}
