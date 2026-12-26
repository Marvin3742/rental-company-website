// GET    /api/admin/leads                         → all leads (newest activity first), with notes + booking
// GET    /api/admin/leads?view=customers          → people grouped by email/phone across bookings + leads
// GET    /api/admin/leads?view=conversions        → booked MANUAL bookings with a gclid, for a Google Ads
//                                                    offline-conversion upload (online ones are tracked by the tag)
// PATCH  /api/admin/leads { id, action, ... }     → setStatus {status} | addNote {body} | createCode {kind, value}
// DELETE /api/admin/leads { id }                  → delete a lead (spam / test)
import { withApi, HttpError } from "../http.js";
import { prisma } from "../prisma.js";
import { requireAdmin } from "../auth.js";
import { generateCode } from "../discounts.js";
import { contactKey } from "../leadDraft.js";

const STATUSES = ["NEW", "CONTACTED", "OFFERED", "WON", "LOST"];
const BOOKED = ["UPCOMING", "COMPLETED"];
const leadInclude = {
  notes: { orderBy: { createdAt: "desc" } },
  booking: { select: { id: true, status: true, source: true, totalCents: true, taxCents: true } },
};

function serialize(l) {
  return {
    id: l.id,
    status: l.status,
    name: l.name,
    email: l.email,
    phone: l.phone,
    eventDate: l.eventDate ? l.eventDate.toISOString().slice(0, 10) : null,
    city: l.city,
    zip: l.zip,
    cart: Array.isArray(l.cart) ? l.cart : [],
    estimatedCents: l.estimatedCents,
    clickIdType: l.clickIdType,
    clickId: l.clickId,
    utmSource: l.utmSource,
    utmMedium: l.utmMedium,
    utmCampaign: l.utmCampaign,
    createdAt: l.createdAt.toISOString(),
    lastSeenAt: l.lastSeenAt.toISOString(),
    booking: l.booking,
    booked: Boolean(l.booking && BOOKED.includes(l.booking.status)),
    notes: l.notes.map((n) => ({ id: n.id, body: n.body, createdAt: n.createdAt.toISOString() })),
  };
}

// Revenue for a booking, pre-tax (WEB stores tax beside the total, MANUAL inside it).
const revenueCents = (b) => (b.source === "MANUAL" ? b.totalCents - b.taxCents : b.totalCents);

async function customers() {
  const [bookings, leads] = await Promise.all([
    prisma.booking.findMany({
      where: { status: { in: BOOKED } },
      orderBy: { eventDate: "desc" },
      select: {
        id: true, status: true, source: true, customerName: true, customerEmail: true, customerPhone: true,
        eventDate: true, totalCents: true, taxCents: true,
        lines: { where: { lineType: { not: "PACKAGE_COMPONENT" } }, select: { quantity: true, product: { select: { name: true } }, package: { select: { name: true } } } },
      },
    }),
    prisma.lead.findMany({
      select: { name: true, email: true, phone: true, status: true, lastSeenAt: true, booking: { select: { status: true } } },
    }),
  ]);
  const people = [
    ...bookings.map((b) => ({ name: b.customerName, email: b.customerEmail, phone: b.customerPhone, booking: b })),
    // Not ...l: a lead has its own `booking` field, which would pass it off as a booking row.
    ...leads.map((l) => ({ name: l.name, email: l.email, phone: l.phone, lead: l })),
  ];

  // A person is their phone number. An email only joins records when it has
  // been used with a single phone: the same email typed on several different
  // people's manual bookings (a placeholder) must not merge them.
  const phonesByEmail = new Map();
  for (const r of people) {
    const e = contactKey({ email: r.email });
    const p = contactKey({ phone: r.phone });
    if (!e) continue;
    if (!phonesByEmail.has(e)) phonesByEmail.set(e, new Set());
    if (p) phonesByEmail.get(e).add(p);
  }
  const keyFor = (r) => {
    const p = contactKey({ phone: r.phone });
    if (p) return p;
    const e = contactKey({ email: r.email });
    if (!e) return null;
    const phones = phonesByEmail.get(e);
    return phones?.size === 1 ? [...phones][0] : e;
  };

  const byKey = new Map();
  for (const r of people) {
    const key = keyFor(r);
    if (!key) continue;
    let p = byKey.get(key);
    if (!p) {
      p = { id: key, name: null, email: null, phone: null, bookings: 0, spentCents: 0, lastEventDate: null, openLeads: 0, lastActivity: null, orders: [] };
      byKey.set(key, p);
    }
    p.name ||= r.name || null;
    p.email ||= r.email || null;
    p.phone ||= r.phone || null;
    if (r.booking) {
      const b = r.booking;
      const d = b.eventDate.toISOString().slice(0, 10);
      p.bookings += 1;
      p.spentCents += revenueCents(b);
      if (!p.lastEventDate || d > p.lastEventDate) p.lastEventDate = d;
      if (!p.lastActivity || d > p.lastActivity) p.lastActivity = d;
      p.orders.push({
        id: b.id, eventDate: d, status: b.status, source: b.source, name: b.customerName, totalCents: revenueCents(b),
        items: b.lines.map((l) => `${l.quantity} × ${l.product?.name ?? l.package?.name ?? "item"}`),
      });
    } else {
      const l = r.lead;
      const booked = l.booking && BOOKED.includes(l.booking.status);
      if (!booked && !["WON", "LOST"].includes(l.status)) p.openLeads += 1;
      const d = l.lastSeenAt.toISOString().slice(0, 10);
      if (!p.lastActivity || d > p.lastActivity) p.lastActivity = d;
    }
  }

  return [...byKey.values()].sort(
    (a, b) => b.spentCents - a.spentCents || (b.lastActivity ?? "").localeCompare(a.lastActivity ?? "")
  );
}

/** "2026-12-21 14:05:00-05:00" in Naples time, the format Google Ads' upload template takes. */
function adsTime(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
      timeZoneName: "longOffset",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  const offset = (parts.timeZoneName || "GMT-05:00").replace("GMT", "") || "+00:00";
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}${offset}`;
}

async function conversions() {
  const rows = await prisma.booking.findMany({
    where: { source: "MANUAL", status: { in: BOOKED }, clickId: { not: null } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, customerName: true, eventDate: true, clickId: true, clickIdType: true,
      confirmedAt: true, createdAt: true, totalCents: true, taxCents: true, source: true,
    },
  });
  return rows.map((b) => ({
    bookingId: b.id,
    customerName: b.customerName,
    eventDate: b.eventDate.toISOString().slice(0, 10),
    clickId: b.clickId,
    clickIdType: b.clickIdType,
    conversionTime: adsTime(b.confirmedAt ?? b.createdAt),
    valueCents: revenueCents(b),
  }));
}

export default withApi({
  async GET(req) {
    requireAdmin(req);
    const view = req.query?.view;
    if (view === "customers") return customers();
    if (view === "conversions") return conversions();
    const leads = await prisma.lead.findMany({ orderBy: { lastSeenAt: "desc" }, include: leadInclude, take: 500 });
    return leads.map(serialize);
  },

  async PATCH(req) {
    requireAdmin(req);
    const { id, action } = req.body ?? {};
    if (!id || !action) throw new HttpError(400, "id and action are required");
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new HttpError(404, "Lead not found");

    switch (action) {
      case "setStatus": {
        const { status } = req.body;
        if (!STATUSES.includes(status)) throw new HttpError(400, "Invalid status");
        await prisma.lead.update({ where: { id }, data: { status } });
        break;
      }

      case "addNote": {
        const body = typeof req.body.body === "string" ? req.body.body.trim().slice(0, 2000) : "";
        if (!body) throw new HttpError(400, "Note is empty");
        await prisma.$transaction([
          prisma.leadNote.create({ data: { leadId: id, body } }),
          // Writing a note means they were contacted.
          ...(lead.status === "NEW" ? [prisma.lead.update({ where: { id }, data: { status: "CONTACTED" } })] : []),
        ]);
        break;
      }

      case "createCode": {
        // A one-time code, the same kind as Admin → Discounts makes, logged on the lead.
        const { kind, value } = req.body;
        if (!["PERCENT", "FIXED"].includes(kind)) throw new HttpError(400, "kind must be PERCENT or FIXED");
        const n = Number(value);
        if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, "value must be a positive integer");
        if (kind === "PERCENT" && n > 100) throw new HttpError(400, "Percent discount can't exceed 100");
        const code = await generateCode();
        const label = kind === "PERCENT" ? `${n}% off` : `$${(n / 100).toFixed(2)} off`;
        const who = lead.name || lead.email || lead.phone || "lead";
        await prisma.$transaction([
          prisma.discountCode.create({ data: { code, kind, value: n, note: `Lead: ${who}`.slice(0, 200) } }),
          prisma.leadNote.create({ data: { leadId: id, body: `Created discount code ${code} (${label})` } }),
          ...(["NEW", "CONTACTED"].includes(lead.status) ? [prisma.lead.update({ where: { id }, data: { status: "OFFERED" } })] : []),
        ]);
        break;
      }

      default:
        throw new HttpError(400, `Unknown action "${action}"`);
    }

    const updated = await prisma.lead.findUnique({ where: { id }, include: leadInclude });
    return serialize(updated);
  },

  async DELETE(req) {
    requireAdmin(req);
    const { id } = req.body ?? {};
    if (!id) throw new HttpError(400, "id is required");
    const { count } = await prisma.lead.deleteMany({ where: { id } });
    if (count === 0) throw new HttpError(404, "Lead not found");
    return { id, deleted: true };
  },
});
