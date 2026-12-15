// Tiered delivery fee by straight-line distance from the shop, plus the
// delivery county (which sets the sales tax rate).
// Geocoding uses the free US Census service (no API key). Distance is haversine
// (a "radius"), matching how the tiers are defined.

import { ZIP_AREAS } from "./zipAreas.js";
import { taxRateBpsForCounty } from "../../src/lib/salesTax.js";

// Shop origin: 931 San Remo Ave, Naples, FL 34104 (geocoded via US Census).
const ORIGIN = {
  lat: Number(process.env.DELIVERY_ORIGIN_LAT ?? 26.144767),
  lng: Number(process.env.DELIVERY_ORIGIN_LNG ?? -81.76227),
};

// Ascending tiers: an address within maxMiles pays feeCents. Beyond the last
// tier is not serviceable online.
export const DELIVERY_TIERS = [
  { maxMiles: 10, feeCents: 0 },
  { maxMiles: 25, feeCents: 3000 },
  { maxMiles: 50, feeCents: 6000 },
];
const MAX_MILES = DELIVERY_TIERS[DELIVERY_TIERS.length - 1].maxMiles;

function haversineMiles(a, b) {
  const R = 3958.7613; // Earth radius, miles
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Build a clean single-line query (no unit/notes) for geocoding. */
function geocodeQuery({ street, city, state, zip }) {
  return [street, city, state, zip].filter(Boolean).join(", ");
}

/** Census address matches (with county), [] for no match, or null if the service failed. */
async function censusMatches(parts) {
  const url =
    "https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress" +
    `?address=${encodeURIComponent(geocodeQuery(parts))}` +
    "&benchmark=Public_AR_Current&vintage=Current_Current&layers=Counties&format=json";
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.result?.addressMatches) ? data.result.addressMatches : null;
  } catch {
    return null;
  }
}

const zip5 = (zip) => String(zip ?? "").trim().slice(0, 5);
const countyOf = (match) => match?.geographies?.Counties?.[0]?.NAME?.replace(/ County$/, "") ?? null;
const fromMatch = (m) => ({
  lat: Number(m.coordinates.y),
  lng: Number(m.coordinates.x),
  county: countyOf(m),
  approximate: false,
});

/**
 * Where to measure delivery from. The Census geocoder sometimes returns only a
 * similar-sounding road in another ZIP ("Golden Gate Pkwy, 34105" comes back as
 * Golden Gate Blvd, 34120, 13 mi away) or nothing at all for real addresses.
 * So: a match in the customer's ZIP wins; otherwise the center of their ZIP
 * area (approximate); otherwise, for a ZIP outside our table, the first match.
 * @param matches Census addressMatches, or null if the lookup failed
 * @returns { lat, lng, county, approximate } or null
 */
export function pickLocation(matches, zip) {
  const z = zip5(zip);
  const inZip = matches?.find((m) => m.addressComponents?.zip === z);
  if (inZip) return fromMatch(inZip);
  const area = ZIP_AREAS[z];
  if (area) return { lat: area[0], lng: area[1], county: area[2], approximate: true };
  return matches?.[0] ? fromMatch(matches[0]) : null;
}

/**
 * Quote delivery for a structured address.
 * @returns { serviceable, feeCents, miles, county, taxRateBps, approximate, reason? }
 *   reason: "unverified" (couldn't place it) | "too_far" (> max tier)
 *   approximate: true when measured from the ZIP's center, not the street address
 */
export async function quoteDelivery(parts) {
  const geo = pickLocation(await censusMatches(parts), parts.zip);
  if (!geo) return { serviceable: false, reason: "unverified", feeCents: 0, miles: null };

  const miles = haversineMiles(ORIGIN, geo);
  const where = { county: geo.county, taxRateBps: taxRateBpsForCounty(geo.county), approximate: geo.approximate };
  if (miles > MAX_MILES) {
    return { serviceable: false, reason: "too_far", feeCents: 0, miles: Math.round(miles), ...where };
  }
  const tier = DELIVERY_TIERS.find((t) => miles <= t.maxMiles);
  return { serviceable: true, feeCents: tier.feeCents, miles: Math.round(miles * 10) / 10, ...where };
}
