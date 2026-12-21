// Who is signed in to the admin (role, language) and the admin UI's translations.
// English strings are the keys: t("Bookings") returns the Spanish text when the
// language is "es" and falls back to the English text for anything untranslated.
// Placeholders: t("No bookings on {date}.", { date }).
// Only the tabs read-only accounts can see are translated (Bookings, Inventory,
// Finances, Leads) plus the shell and login; master-only screens stay English.
import { createContext, useContext } from "react";
import ES from "./es.js";

export const AdminContext = createContext({ role: "MASTER", locale: "en" });

const LOCALE_KEY = "solimar_admin_locale";

/** The language this browser last used in the admin (before sign-in, the login page uses it). */
export function savedLocale() {
  try {
    return localStorage.getItem(LOCALE_KEY) === "es" ? "es" : "en";
  } catch {
    return "en";
  }
}
export function saveLocale(locale) {
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    /* ignore */
  }
}

export function translate(locale, text, vars) {
  const s = (locale === "es" && ES[text]) || text;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
}

/** Long date ("Saturday, June 27, 2026" / "sábado, 27 de junio de 2026") from "YYYY-MM-DD". */
export function formatDateFor(locale, iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale === "es" ? "es-US" : "en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function useAdmin() {
  const { role, locale } = useContext(AdminContext);
  return {
    role,
    locale,
    canEdit: role === "MASTER",
    t: (text, vars) => translate(locale, text, vars),
    fmtDate: (iso) => formatDateFor(locale, iso),
  };
}
