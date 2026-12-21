// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeLeadDraft, contactKey } from "../lib/server/leadDraft.js";

test("no usable email or phone means nothing to save", () => {
  assert.equal(normalizeLeadDraft({}), null);
  assert.equal(normalizeLeadDraft({ email: "nope", phone: "123" }), null);
  assert.equal(normalizeLeadDraft(null), null);
});

test("keeps a valid email or a 10-digit phone", () => {
  assert.equal(normalizeLeadDraft({ email: " Ann@Example.com " }).data.email, "ann@example.com");
  const byPhone = normalizeLeadDraft({ phone: "+1 (239) 555-0100" });
  assert.equal(byPhone.data.phone, "+1 (239) 555-0100");
  assert.equal(byPhone.data.email, null);
});

test("drops bad fields instead of failing", () => {
  const d = normalizeLeadDraft({
    email: "a@b.co",
    eventDate: "next friday",
    zip: "3410",
    leadId: "'; drop table",
    clickId: { type: "fbclid", value: "x" },
    lines: [
      { kind: "product", slug: "white-chair", quantity: 20 },
      { kind: "product", slug: "tent", quantity: 0 },
      { kind: "other", slug: "x", quantity: 1 },
      { kind: "package", slug: "bad slug!", quantity: 1 },
    ],
  });
  assert.equal(d.data.eventDate, null);
  assert.equal(d.data.zip, null);
  assert.equal(d.leadId, null);
  assert.equal(d.data.clickId, null);
  assert.deepEqual(d.lines, [{ kind: "product", slug: "white-chair", quantity: 20 }]);
});

test("keeps date, zip, ad click and utm tags", () => {
  const d = normalizeLeadDraft({
    email: "a@b.co",
    eventDate: "2027-02-14",
    zip: "34102",
    leadId: "clx1abc2def3ghi4",
    clickId: { type: "gclid", value: "Cj0KCQ_abc-1" },
    utm: { source: "google", medium: "cpc", campaign: "naples-tents" },
  });
  assert.equal(d.data.eventDate.toISOString(), "2027-02-14T00:00:00.000Z");
  assert.equal(d.data.zip, "34102");
  assert.equal(d.leadId, "clx1abc2def3ghi4");
  assert.equal(d.data.clickIdType, "gclid");
  assert.equal(d.data.utmMedium, "cpc");
});

test("contactKey matches people by email first, then phone digits", () => {
  assert.equal(contactKey({ email: "A@B.co", phone: "2395550100" }), "e:a@b.co");
  assert.equal(contactKey({ email: "", phone: "(239) 555-0100" }), "p:2395550100");
  assert.equal(contactKey({ phone: "1-239-555-0100" }), "p:2395550100");
  assert.equal(contactKey({}), null);
});
