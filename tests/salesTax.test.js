// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { taxRateBpsForCounty, computeSalesTax, formatTaxRate } from "../src/lib/salesTax.js";

test("county rates: 6% state plus the county surtax", () => {
  assert.equal(taxRateBpsForCounty("Collier"), 600);
  assert.equal(taxRateBpsForCounty("Lee"), 650);
  assert.equal(taxRateBpsForCounty("Hendry"), 750);
  assert.equal(taxRateBpsForCounty("Charlotte"), 700);
});

test("unknown or missing county falls back to the state rate", () => {
  assert.equal(taxRateBpsForCounty("Atlantis"), 600);
  assert.equal(taxRateBpsForCounty(null), 600);
});

test("tax rounds to the nearest cent", () => {
  assert.equal(computeSalesTax(4000, 600), 240); // 20 chairs, Naples
  assert.equal(computeSalesTax(61900, 650), 4024); // $4,023.50 rounds up
  assert.equal(computeSalesTax(275, 600), 17); // 16.5 → 17
  assert.equal(computeSalesTax(0, 600), 0);
  assert.equal(computeSalesTax(5000, 0), 0);
});

test("rates print without trailing zeros", () => {
  assert.equal(formatTaxRate(600), "6%");
  assert.equal(formatTaxRate(650), "6.5%");
});
