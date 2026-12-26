import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Montserrat, self-hosted (same weights the site used from Google Fonts).
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/700.css";
import "./styles/global.css";
import App from "./App";
import { initAds, setSiteLanguage } from "./lib/analytics";
import { useLang } from "./lib/i18n";

// Before the router mounts, so an ad click id in the landing URL is read as-is.
initAds();
setSiteLanguage(useLang.getState().lang);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
