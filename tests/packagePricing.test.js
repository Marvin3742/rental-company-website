// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  packageRegularCents,
  roundToFiveDollars,
  discountedPackageCents,
  packagePriceCents,
  packageIncludes,
} from "../src/lib/packagePricing.js";

const tent = { name: "20×30 Premium Frame Tent", priceCents: 22500, category: "TENTS_TABLES_CHAIRS", sortOrder: 0 };
const table = { name: "8FT White Folding Table", priceCents: 1200, category: "TENTS_TABLES_CHAIRS", sortOrder: 3 };
const chair = { name: "Plastic Folding Chairs", priceCents: 200, category: "TENTS_TABLES_CHAIRS", sortOrder: 4 };
const slide = { name: "18FT Baja Splash Dual Lane Waterslide", priceCents: 32500, category: "INFLATABLES", sortOrder: 0 };

// Deliberately out of order: the card lists tents/tables/chairs first, then inflatables.
const items = [
  { quantity: 1, product: slide },
  { quantity: 72, product: chair },
  { quantity: 1, product: tent },
  { quantity: 9, product: table },
];

test("regular price is the items at their own prices", () => {
  assert.equal(packageRegularCents(items), 80200); // 225 + 9×12 + 72×2 + 325
});

test("10% off, rounded to the nearest $5", () => {
  assert.equal(packagePriceCents({ discountPct: 10, items }), 72000); // 721.80 → 720
  assert.equal(discountedPackageCents(47700, 10), 43000); // 429.30 → 430
  assert.equal(discountedPackageCents(68100, 10), 61500); // 612.90 → 615
});

test("rounding goes to the nearest $5 either way, halves up", () => {
  assert.equal(roundToFiveDollars(42240), 42000); // 422.40 → 420
  assert.equal(roundToFiveDollars(42260), 42500); // 422.60 → 425
  assert.equal(roundToFiveDollars(42750), 43000); // 427.50 → 430
});

test("no discount = the exact item total; custom price = the typed price", () => {
  assert.equal(packagePriceCents({ discountPct: 0, items }), 80200);
  assert.equal(packagePriceCents({ discountPct: null, priceCents: 71500, items }), 71500);
});

test("a price change on an item flows into the package price", () => {
  const pricier = items.map((it) => (it.product === chair ? { ...it, product: { ...chair, priceCents: 300 } } : it));
  assert.equal(packagePriceCents({ discountPct: 10, items: pricier }), 78500); // 874 × 0.9 = 786.60 → 785
});

test("card lines follow the items, sorted like the rentals page", () => {
  assert.deepEqual(packageIncludes({ items }), [
    "20×30 Premium Frame Tent",
    "8FT White Folding Table x 9",
    "Plastic Folding Chairs x 72",
    "18FT Baja Splash Dual Lane Waterslide",
  ]);
});

test("a package with no items falls back to its old hand-written lines", () => {
  assert.deepEqual(packageIncludes({ items: [], includesDisplay: ["Custom line"] }), ["Custom line"]);
});
