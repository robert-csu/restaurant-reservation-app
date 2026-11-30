import { useEffect, useRef } from "react";

interface Props {
  onSetUp: () => void;
  onClose: () => void;
}

// Pop-up shown after sign-in when the user has no preference profile yet (UC-02 exception 3a).
export function ProfileModal({ onSetUp, onClose }: Props) {
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primaryRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <h2 id="profile-modal-title">Set up your profile</h2>
        <p className="muted">
          Tell us where you like to eat, your party size, budget, favorite cuisines and any dietary needs. We'll use it
          to rank restaurants for you. Until then, results are general picks near you.
        </p>
        <div className="modal-actions">
          <button ref={primaryRef} type="button" className="btn btn-primary" onClick={onSetUp}>
            Set up profile
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
