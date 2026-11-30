import { useEffect, useRef, useState } from "react";
import type { View } from "../lib/useHashView";

interface Props {
  email: string;
  onNavigate: (view: View) => void;
  onSignOut: () => void;
}

const ITEMS: { view: View; label: string; detail: string }[] = [
  { view: "preferences", label: "My preferences", detail: "Location, budget, cuisines, dietary needs" },
  { view: "favorites", label: "Favorites & hidden", detail: "Places you saved or hid" },
  { view: "account", label: "Account settings", detail: "Password and account deletion" },
  { view: "help", label: "Help & about", detail: "How picks work, allergy notice" },
];

// The avatar button in the top right and its dropdown.
export function AccountMenu({ email, onNavigate, onSignOut }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close when clicking anywhere outside the menu, or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(view: View) {
    setOpen(false);
    onNavigate(view);
  }

  const initial = (email.trim()[0] ?? "?").toUpperCase();

  return (
    <div className="account" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="avatar"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen((o) => !o)}
      >
        {initial}
      </button>

      {open && (
        <div className="menu" role="menu">
          <div className="menu-head">
            <span className="menu-label">Signed in as</span>
            <span className="menu-email">{email}</span>
          </div>
          {ITEMS.map((item) => (
            <button key={item.view} type="button" role="menuitem" className="menu-item" onClick={() => choose(item.view)}>
              <span>{item.label}</span>
              <small>{item.detail}</small>
            </button>
          ))}
          <div className="menu-divider" role="separator" />
          <button type="button" role="menuitem" className="menu-item" onClick={onSignOut}>
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}
