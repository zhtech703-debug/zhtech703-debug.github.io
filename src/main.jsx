import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import "./index.css";
import App from "./App";
import { FinanceProvider } from "./lib/store";
import { initInstallPrompt } from "./lib/install";

initInstallPrompt();

const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  if (isNativeApp) {
    // In the Android/iOS WebView the app is served from local assets. A stale
    // service worker from an older APK can keep serving old files, so purge it.
    navigator.serviceWorker
      .getRegistrations?.()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => undefined);
    if (window.caches?.keys) {
      window.caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
        .catch(() => undefined);
    }
  } else {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    });
  }
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <FinanceProvider>
      <App />
    </FinanceProvider>
  </StrictMode>,
);
