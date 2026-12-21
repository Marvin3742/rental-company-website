// Leads: checkout drafts saved as soon as the customer types a usable email or
// phone, so an abandoned checkout still reaches the admin's Leads tab. Saving
// is best-effort and must never get in the way of the checkout itself.
import { prisma } from "./prisma.js";
import { resolveCart } from "./booking.js";
import { normalizeLeadDraft } from "./leadDraft.js";

const REUSE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
// A lead is still open while it has no booking, or only one that never went
// through (Stripe page abandoned → EXPIRED, or PENDING / CANCELLED).
const BOOKED = ["UPCOMING", "COMPLETED"];
const OPEN_BOOKING = { OR: [{ bookingId: null }, { booking: { status: { notIn: BOOKED } } }] };

/** Price the draft's lines from the DB, for display. Unknown/inactive items fall back to unpriced. */
async function priceCart(lines) {
  if (lines.length === 0) return { cart: [], estimatedCents: 0 };
  try {
    const { displayLines, subtotalCents } = await resolveCart(lines);
    // displayLines line up 1:1 with lines.
    const cart = lines.map((l, i) => ({
      ...l,
      name: displayLines[i]?.name ?? l.slug,
      unitPriceCents: displayLines[i]?.unitPriceCents ?? 0,
    }));
    return { cart, estimatedCents: subtotalCents };
  } catch {
    return { cart: lines.map((l) => ({ ...l, name: l.slug, unitPriceCents: 0 })), estimatedCents: 0 };
  }
}

/** Drop nulls so an update never erases something the customer typed earlier. */
const present = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v != null));

/**
 * Create or update the draft lead for this checkout. Returns { leadId } (null
 * when there's no usable contact yet).
 */
export async function saveLeadDraft(body) {
  const draft = normalizeLeadDraft(body);
  if (!draft) return { leadId: null };

  const { cart, estimatedCents } = await priceCart(draft.lines);
  const cartData = draft.lines.length > 0 ? { cart, estimatedCents } : {};
  const now = new Date();

  // 1. The lead this browser already started, if it hasn't turned into a booking yet.
  let lead = draft.leadId ? await prisma.lead.findFirst({ where: { id: draft.leadId, ...OPEN_BOOKING } }) : null;

  // 2. Otherwise an open lead for the same person from the last 30 days (new tab, new device).
  if (!lead) {
    const or = [];
    if (draft.data.email) or.push({ email: draft.data.email });
    if (draft.data.phone) or.push({ phone: draft.data.phone });
    lead = await prisma.lead.findFirst({
      where: { AND: [{ OR: or }, OPEN_BOOKING], status: { in: ["NEW", "CONTACTED", "OFFERED"] }, lastSeenAt: { gte: new Date(now - REUSE_WINDOW_MS) } },
      orderBy: { lastSeenAt: "desc" },
    });
  }

  if (lead) {
    // Keep the first ad click/utm that brought them in.
    const { clickId, clickIdType, utmSource, utmMedium, utmCampaign, ...rest } = draft.data;
    const attribution = lead.clickId || lead.utmSource ? {} : present({ clickId, clickIdType, utmSource, utmMedium, utmCampaign });
    await prisma.lead.update({
      where: { id: lead.id },
      data: { ...present(rest), ...attribution, ...cartData, lastSeenAt: now },
    });
    return { leadId: lead.id };
  }

  const created = await prisma.lead.create({
    data: { ...draft.data, cart, estimatedCents, lastSeenAt: now },
  });
  return { leadId: created.id };
}

/** Link a lead to the booking it became. A no-op if the lead is unknown or already booked. */
export async function linkLeadToBooking(leadId, bookingId, extra = {}) {
  if (typeof leadId !== "string" || !leadId) return;
  await prisma.lead.updateMany({ where: { id: leadId, ...OPEN_BOOKING }, data: { bookingId, ...extra } });
}
