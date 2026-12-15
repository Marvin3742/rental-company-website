// Florida sales tax on rentals: the 6% state rate plus the discretionary surtax
// of the county the rentals are delivered to. Shared by the server (what's
// charged) and the checkout / admin (what's shown), so they can't disagree.
//
// Surtax rates from the Florida Department of Revenue's Form DR-15DSS (the 2026
// and 2027 tables list the same rates for these counties). Lee's 0.5% is set to
// expire 12/31/2028; check the new DR-15DSS each December.
//
// What's taxed: the whole order (rentals, delivery and setup, small-order fee),
// less any discount. Florida taxes a delivery charge the customer can't opt out
// of, and every order here is delivered.

export const FL_STATE_RATE_BPS = 600; // basis points: 600 = 6%

/** County surtax in basis points, for every county within delivery range. */
export const COUNTY_SURTAX_BPS = {
  Collier: 0,
  Lee: 50,
  Hendry: 150,
  Glades: 100,
  Charlotte: 100,
  Highlands: 150,
  Monroe: 150,
  "Miami-Dade": 100,
};

/** Counties offered in the admin manual-booking form, most common first. */
export const MANUAL_TAX_COUNTIES = ["Collier", "Lee", "Hendry"];

/** Total rate (basis points) for a delivery county; unknown county → state rate only. */
export function taxRateBpsForCounty(county) {
  return FL_STATE_RATE_BPS + (COUNTY_SURTAX_BPS[county] ?? 0);
}

/** Tax in cents on a taxable amount, rounded to the nearest cent. */
export function computeSalesTax(taxableCents, rateBps) {
  if (!(taxableCents > 0) || !(rateBps > 0)) return 0;
  return Math.round((taxableCents * rateBps) / 10000);
}

/** 600 → "6%", 650 → "6.5%". */
export function formatTaxRate(rateBps) {
  return `${Number((rateBps / 100).toFixed(2))}%`;
}
