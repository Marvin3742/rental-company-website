// Pure input cleaning for checkout lead drafts (no DB), so it can be unit-tested.
// A draft is best-effort: bad or missing fields are dropped, never an error,
// except that a draft needs a usable email or phone to be worth keeping.

const CLICK_ID_TYPES = ["gclid", "gbraid", "wbraid"];
const MAX_LINES = 50;

const str = (v, max) => {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
};

export const isEmail = (v) => typeof v === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim());
export const phoneDigits = (v) => String(v ?? "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
export const isPhone = (v) => phoneDigits(v).length === 10;

/**
 * @returns null when there is no usable contact (nothing to save), else
 *   { leadId, data: { name, email, phone, eventDate, city, zip, clickId, clickIdType, utm* }, lines }
 */
export function normalizeLeadDraft(body) {
  const b = body && typeof body === "object" ? body : {};
  const email = isEmail(b.email) ? b.email.trim().toLowerCase().slice(0, 254) : null;
  const phone = isPhone(b.phone) ? str(b.phone, 40) : null;
  if (!email && !phone) return null;

  const eventDate =
    typeof b.eventDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.eventDate)
      ? new Date(`${b.eventDate}T00:00:00.000Z`)
      : null;

  const click =
    b.clickId && CLICK_ID_TYPES.includes(b.clickId.type) && /^[A-Za-z0-9_-]{1,255}$/.test(String(b.clickId.value ?? ""))
      ? b.clickId
      : null;
  const utm = b.utm && typeof b.utm === "object" ? b.utm : {};

  const lines = (Array.isArray(b.lines) ? b.lines : [])
    .filter(
      (l) =>
        l &&
        (l.kind === "product" || l.kind === "package") &&
        typeof l.slug === "string" &&
        /^[A-Za-z0-9_-]{1,100}$/.test(l.slug) &&
        Number.isInteger(l.quantity) &&
        l.quantity > 0 &&
        l.quantity <= 1000
    )
    .slice(0, MAX_LINES)
    .map((l) => ({ kind: l.kind, slug: l.slug, quantity: l.quantity }));

  return {
    leadId: typeof b.leadId === "string" && /^[a-z0-9]{10,40}$/.test(b.leadId) ? b.leadId : null,
    data: {
      name: str(b.name, 120),
      email,
      phone,
      eventDate: eventDate && !Number.isNaN(eventDate.getTime()) ? eventDate : null,
      city: str(b.city, 80),
      zip: typeof b.zip === "string" && /^\d{5}$/.test(b.zip) ? b.zip : null,
      clickId: click ? String(click.value) : null,
      clickIdType: click ? click.type : null,
      utmSource: str(utm.source, 100),
      utmMedium: str(utm.medium, 100),
      utmCampaign: str(utm.campaign, 150),
    },
    lines,
  };
}

/** Same person? Matches on lowercased email or on 10-digit phone. */
export function contactKey({ email, phone }) {
  if (email && isEmail(email)) return `e:${email.trim().toLowerCase()}`;
  if (phone && isPhone(phone)) return `p:${phoneDigits(phone)}`;
  return null;
}
