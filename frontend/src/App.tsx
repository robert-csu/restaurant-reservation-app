import { useEffect, useState } from "react";
import { fetchAuthSession, signOut } from "aws-amplify/auth";
import { AuthScreen } from "./auth/AuthScreen";
import { AppShell } from "./AppShell";
import { Splash } from "./components/Splash";
import { MOCK, MOCK_EMAIL } from "./dev/mock";

type AuthState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; email: string };

// Reads the email from the ID token Amplify saved at sign-in.
// No tokens means nobody is signed in.
async function loadUser(): Promise<AuthState> {
  if (MOCK) return MOCK === "signin" ? { status: "signedOut" } : { status: "signedIn", email: MOCK_EMAIL };
  try {
    const session = await fetchAuthSession();
    const idToken = session.tokens?.idToken;
    if (!idToken) return { status: "signedOut" };
    return { status: "signedIn", email: String(idToken.payload.email ?? "") };
  } catch {
    return { status: "signedOut" };
  }
}

export default function App() {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  // On first load, check whether the user is still signed in from last time.
  useEffect(() => {
    loadUser().then(setAuth);
  }, []);

  async function handleSignOut() {
    await signOut();
    window.location.hash = "";
    setAuth({ status: "signedOut" });
  }

  // deleteUser already signed the user out, so just go back to the sign-in screen.
  function handleAccountDeleted() {
    window.location.hash = "";
    setAuth({ status: "signedOut" });
  }

  if (auth.status === "loading") return <Splash />;

  if (auth.status === "signedOut") {
    return <AuthScreen onSignedIn={() => loadUser().then(setAuth)} />;
  }

  return <AppShell email={auth.email} onSignOut={handleSignOut} onAccountDeleted={handleAccountDeleted} />;
}
