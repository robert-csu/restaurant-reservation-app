import { useState } from "react";
import { Logo } from "./components/Logo";
import { AccountMenu } from "./components/AccountMenu";
import { Splash } from "./components/Splash";
import { Discover } from "./pages/Discover";
import { Placeholder } from "./pages/Placeholder";
import { PreferencesPage } from "./pages/PreferencesPage";
import { FavoritesPage } from "./pages/FavoritesPage";
import { SavedProvider } from "./components/SavedProvider";
import { useHashView } from "./lib/useHashView";

interface Props {
  email: string;
  onSignOut: () => void;
}

// The signed-in app: a slim top bar (logo, account menu) and the current page.
export function AppShell({ email, onSignOut }: Props) {
  const [view, go] = useHashView();
  // The splash covers the first load of the Discover page.
  const [booting, setBooting] = useState(view === "discover");

  return (
    <SavedProvider>
    <div className="shell">
      {booting && <Splash />}

      <header className="topbar">
        <button type="button" className="brand" onClick={() => go("discover")} aria-label="Dibs home">
          <Logo size={34} />
          <span className="wordmark">Dibs</span>
        </button>
        <AccountMenu email={email} onNavigate={go} onSignOut={onSignOut} />
      </header>

      {view === "discover" ? (
        <Discover onReady={() => setBooting(false)} onSetUpProfile={() => go("preferences")} />
      ) : view === "favorites" ? (
        <FavoritesPage onBack={() => go("discover")} />
      ) : view === "preferences" ? (
        <PreferencesPage onDone={() => go("discover")} />
      ) : (
        <Placeholder view={view} onBack={() => go("discover")} />
      )}
    </div>
    </SavedProvider>
  );
}
