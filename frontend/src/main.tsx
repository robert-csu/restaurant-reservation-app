import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./lib/amplify";
import "@fontsource-variable/fraunces/opsz.css";
import "./index.css";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
