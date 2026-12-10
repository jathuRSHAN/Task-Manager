import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./index.css";

// Each window loads only its own code, so the always-on floating window stays light.
const label = getCurrentWindow().label;
const App =
  label === "floating"
    ? lazy(() => import("./windows/floating/FloatingApp"))
    : label === "popup"
      ? lazy(() => import("./windows/popup/PopupApp"))
      : lazy(() => import("./windows/main/MainApp"));

document.documentElement.dataset.window = label;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <Suspense fallback={null}>
        <App />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
