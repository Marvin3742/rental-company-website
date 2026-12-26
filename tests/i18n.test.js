// The Spanish site (src/data/es.js) is keyed by the exact English text. These
// tests catch English text that has no Spanish yet (it would show in English on
// the Spanish site) and translations that lost or renamed a {placeholder}.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ES from "../src/data/es.js";
import * as content from "../src/data/content.js";

const strings = (copy) =>
  copy == null || copy === "" ? [] : typeof copy === "string" ? [copy] : Object.values(copy).flatMap(strings);

function siteCopy() {
  const { nav, hero, popularRentalsSection, featuredPackagesSection, rentalsPage, about, faqSection, footer, business, faqs, checkoutNotice } =
    content;
  return [
    ...nav.links.map((l) => l.label),
    hero.subtitle,
    hero.primaryCta,
    hero.secondaryCta,
    popularRentalsSection.title,
    popularRentalsSection.cta,
    featuredPackagesSection.title,
    featuredPackagesSection.subtitle,
    featuredPackagesSection.altLinkText,
    rentalsPage.seo.description,
    rentalsPage.packagesSection.title,
    rentalsPage.packagesSection.subtitle,
    rentalsPage.tentsSection.title,
    rentalsPage.inflatablesSection.title,
    ...rentalsPage.pitch.points,
    about.seo.description,
    about.headline,
    ...about.paragraphs,
    faqSection.eyebrow,
    faqSection.title,
    footer.bottomCta,
    business.hours,
    ...faqs.flatMap((f) => [f.question, f.answer]),
    checkoutNotice.title,
    checkoutNotice.intro,
    ...checkoutNotice.points,
  ].flatMap(strings);
}

/** Every t("…") literal in the public site's components and pages. */
function componentStrings(dir = "src") {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "admin") out.push(...componentStrings(path));
    } else if (/\.jsx?$/.test(name)) {
      for (const m of readFileSync(path, "utf8").matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)) out.push(m[1]);
    }
  }
  return out;
}

test("all site copy in content.js has Spanish", () => {
  const missing = [...new Set(siteCopy())].filter((s) => !ES[s]);
  assert.deepEqual(missing, []);
});

test("every t() text in the public site has Spanish", () => {
  const missing = [...new Set(componentStrings())].filter((s) => !ES[s]);
  assert.deepEqual(missing, []);
});

test("Spanish keeps every {placeholder} of the English", () => {
  const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  const wrong = Object.entries(ES).filter(([en, es]) => holes(en).join() !== holes(es).join()).map(([en]) => en);
  assert.deepEqual(wrong, []);
});
