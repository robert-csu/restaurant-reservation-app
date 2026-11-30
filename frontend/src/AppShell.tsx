import { useState } from "react";
import { Logo } from "./components/Logo";
import { AccountMenu } from "./components/AccountMenu";
import { Splash } from "./components/Splash";
import { Discover } from "./pages/Discover";
import { HelpPage } from "./pages/HelpPage";
import { PreferencesPage } from "./pages/PreferencesPage";
import { FavoritesPage } from "./pages/FavoritesPage";
import { AccountPage } from "./pages/AccountPage";
import { SavedProvider } from "./components/SavedProvider";
import { useHashView } from "./lib/useHashView";

interface Props {
  email: string;
  onSignOut: () => void;
  onAccountDeleted: () => void;
}

// The signed-in app: a slim top bar (logo, account menu) and the current page.
export function AppShell({ email, onSignOut, onAccountDeleted }: Props) {
  const [view, go] = useHashView();
  // The splash covers the first load of the Discover page.
  const [booting, setBooting] = useState(view === "discover");
  // Discover stays mounted (just hidden) once opened, so going to another page and back
  // keeps the results instead of running the Google search again.
  const [discoverOpened, setDiscoverOpened] = useState(view === "discover");
  if (view === "discover" && !discoverOpened) setDiscoverOpened(true);
  // Bumped after the profile is saved: Discover starts over with the new preferences.
  const [discoverKey, setDiscoverKey] = useState(0);

  return (
    <SavedProvider>
      <div className="shell">
        {booting && view === "discover" && <Splash />}

        <header className="topbar">
          <button type="button" className="brand" onClick={() => go("discover")} aria-label="Dibs home">
            <Logo size={34} />
            <span className="wordmark">Dibs</span>
          </button>
          <AccountMenu email={email} onNavigate={go} onSignOut={onSignOut} />
        </header>

        {discoverOpened && (
          <div hidden={view !== "discover"}>
            <Discover key={discoverKey} onReady={() => setBooting(false)} onSetUpProfile={() => go("preferences")} />
          </div>
        )}

        {view === "favorites" && <FavoritesPage onBack={() => go("discover")} />}
        {view === "preferences" && (
          <PreferencesPage
            onDone={(saved) => {
              if (saved) setDiscoverKey((k) => k + 1);
              go("discover");
            }}
          />
        )}
        {view === "account" && <AccountPage email={email} onDeleted={onAccountDeleted} />}
        {view === "help" && <HelpPage onBack={() => go("discover")} onPreferences={() => go("preferences")} />}
      </div>
    </SavedProvider>
  );
}
