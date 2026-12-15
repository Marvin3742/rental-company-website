import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Montserrat, self-hosted (same weights the site used from Google Fonts).
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/700.css";
import "./styles/global.css";
import App from "./App";
import { initAds } from "./lib/analytics";

// Before the router mounts, so an ad click id in the landing URL is read as-is.
initAds();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
