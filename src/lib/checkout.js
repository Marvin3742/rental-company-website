// Client helpers for the checkout + booking endpoints.

/** Start checkout: create the hold + Stripe session. Returns { url, bookingId }. */
export async function startCheckout(payload) {
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Checkout failed");
    err.status = res.status;
    err.shortfalls = data.shortfalls;
    throw err;
  }
  return data;
}

const LEAD_KEY = "solimar_lead_id";

/** This browser's checkout lead, if one was saved. */
export function getLeadId() {
  try {
    return localStorage.getItem(LEAD_KEY) || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Save the checkout so far as a lead (best-effort; never throws). Only worth
 * calling once there's an email or phone. Remembers the returned lead id.
 */
export async function saveLeadDraft(payload) {
  try {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "draft", leadId: getLeadId(), ...payload }),
      keepalive: true,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.leadId) localStorage.setItem(LEAD_KEY, data.leadId);
  } catch {
    /* a lead is nice to have; never get in the customer's way */
  }
}

/** Public settings used to display deposit / delivery amounts. */
export async function fetchSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Could not load settings");
  return res.json();
}

/** Quote the delivery fee for a structured address. */
export async function fetchDeliveryQuote(parts) {
  const res = await fetch("/api/delivery-quote", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(parts),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Delivery quote failed");
    err.status = res.status;
    throw err;
  }
  return data;
}

/** Preview a discount code without redeeming it. */
export async function fetchDiscountQuote({ code, subtotalCents, deliveryFeeCents }) {
  const res = await fetch("/api/discount-quote", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, subtotalCents, deliveryFeeCents }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Could not check that code");
    err.status = res.status;
    throw err;
  }
  return data;
}

/** Booking status (for the success page to poll until UPCOMING). */
export async function fetchBooking(id) {
  const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error("Could not load booking");
  return res.json();
}
