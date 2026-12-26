// Public-site language: English or Spanish. English text is the key, as in the
// admin: t("Your cart") gives the Spanish from src/data/es.js when the language
// is "es", and the English text itself for anything without a translation, so a
// missing entry shows English instead of breaking the page.
// Placeholders: t("Add {name} to cart", { name }).
//
// The language is, in order: ?lang=es|en in the URL (it sticks, so an ad can
// link straight to Spanish), then the visitor's own earlier choice, then
// Spanish if it is the browser's first language.
import { useMemo } from "react";
import { create } from "zustand";
import ES from "../data/es.js";
import { trackEvent, setSiteLanguage } from "./analytics";

export const LANGS = ["en", "es"];
const KEY = "solimar_lang";

function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
function store(lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
}

export function detectLang() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (LANGS.includes(fromUrl)) {
      store(fromUrl);
      return fromUrl;
    }
    const saved = stored();
    if (LANGS.includes(saved)) return saved;
    const first = navigator.languages?.[0] || navigator.language || "";
    return /^es\b/i.test(first) ? "es" : "en";
  } catch {
    return "en";
  }
}

export const useLang = create((set) => ({
  lang: typeof window === "undefined" ? "en" : detectLang(),
  setLang: (lang) => {
    if (!LANGS.includes(lang)) return;
    store(lang);
    set({ lang });
    setSiteLanguage(lang);
    trackEvent("language_switch", { language: lang });
  },
}));

/**
 * English → the current language. Catalog text from the database also matches
 * two patterns, so new quantities and package numbers need no entry:
 * "Package #3" and "<item name> x 40".
 */
export function translate(lang, text, vars) {
  if (text == null || text === "") return text;
  let s = text;
  if (lang === "es") {
    if (ES[text]) s = ES[text];
    else {
      const pkg = /^Package #(\d+)$/.exec(text);
      const qty = /^(.+) x (\d+)$/.exec(text);
      if (pkg) s = `Paquete #${pkg[1]}`;
      else if (qty && ES[qty[1]]) s = `${ES[qty[1]]} x ${qty[2]}`;
    }
  }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
}

/** Translate settings-dependent copy (a string, or { deposit, noDeposit }) before settingsCopy fills it in. */
export function translateCopy(lang, copy) {
  if (copy == null || typeof copy === "string") return translate(lang, copy);
  return Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, translate(lang, v)]));
}

/** t(text, vars) for the current language; t.lang is "en" or "es", t.copy translates settings copy. */
export function useT() {
  const lang = useLang((s) => s.lang);
  return useMemo(
    () =>
      Object.assign((text, vars) => translate(lang, text, vars), {
        lang,
        copy: (copy) => translateCopy(lang, copy),
      }),
    [lang]
  );
}
