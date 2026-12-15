// Run with: npm test
// How the delivery quote picks the point to measure from, given what the
// Census geocoder returned (no network here: matches are hand-made).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickLocation } from "../lib/server/delivery.js";
import { ZIP_AREAS } from "../lib/server/zipAreas.js";

const match = (zip, lat, lng, county) => ({
  coordinates: { x: lng, y: lat },
  addressComponents: { zip },
  geographies: { Counties: [{ NAME: `${county} County` }] },
});

test("a match in the customer's ZIP is used as-is", () => {
  const loc = pickLocation([match("34120", 26.2, -81.6, "Collier"), match("34105", 26.18, -81.77, "Collier")], "34105");
  assert.deepEqual(loc, { lat: 26.18, lng: -81.77, county: "Collier", approximate: false });
});

test("only wrong-ZIP matches → center of the customer's ZIP, flagged approximate", () => {
  // "1515 Golden Gate Pkwy, 34105" comes back as Golden Gate Blvd in 34120.
  const loc = pickLocation([match("34120", 26.2, -81.6, "Collier")], "34105");
  const [lat, lng, county] = ZIP_AREAS["34105"];
  assert.deepEqual(loc, { lat, lng, county, approximate: true });
});

test("no match, or the lookup failed → center of the ZIP", () => {
  assert.equal(pickLocation([], "34109").approximate, true);
  assert.equal(pickLocation(null, "34134").county, "Lee");
});

test("ZIP+4 input still matches", () => {
  assert.equal(pickLocation([match("34105", 26.18, -81.77, "Collier")], "34105-1234").approximate, false);
});

test("a ZIP outside the table falls back to the first match, else nothing", () => {
  assert.equal(pickLocation([match("32801", 28.5, -81.4, "Orange")], "32801").county, "Orange");
  assert.equal(pickLocation([], "32801"), null);
  assert.equal(pickLocation(null, "32801"), null);
});

test("the shop's own area is in the table", () => {
  for (const zip of ["34102", "34104", "34105", "34109", "34110", "34134", "34145"]) {
    assert.ok(ZIP_AREAS[zip], `missing ${zip}`);
  }
});
