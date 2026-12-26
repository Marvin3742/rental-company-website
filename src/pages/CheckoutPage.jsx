import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { DayPicker } from "react-day-picker";
import { es as dayPickerEs } from "react-day-picker/locale";
import "react-day-picker/style.css";
import SeoHead from "../lib/seo";
import Container from "../components/ui/Container";
import Button from "../components/ui/Button";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useCart, selectSubtotalCents } from "../store/cart";
import { formatCents } from "../lib/format";
import { checkCartAvailability, toISODate, formatDateLong } from "../lib/availability";
import { startCheckout, fetchDeliveryQuote, fetchDiscountQuote, saveLeadDraft, getLeadId } from "../lib/checkout";
import { useSettings } from "../lib/settings";
import { settingsCopy } from "../lib/settingsCopy";
import { computeSmallOrderFee } from "../lib/smallOrderFee";
import { computeSalesTax, formatTaxRate } from "../lib/salesTax";
import {
  trackBeginCheckout,
  trackCheckoutStep,
  trackCheckoutError,
  getClickId,
  getUtm,
  rememberCustomerForConversion,
} from "../lib/analytics";
import { business, checkoutNotice } from "../data/content";
import { useT } from "../lib/i18n";
import "./CheckoutPage.css";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Fixed 30-minute time slots, independent of the current time.
const buildTimeOptions = (startMins, endMins) => {
  const opts = [];
  for (let mins = startMins; mins <= endMins; mins += 30) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const label = `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
    opts.push({ value, label });
  }
  return opts;
};

// Drop-off and pickup both run 6:30 AM – 3:00 PM.
const DROPOFF_OPTIONS = buildTimeOptions(6 * 60 + 30, 15 * 60);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const hasPhone = (v) => v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length === 10;
const PICKUP_OPTIONS = buildTimeOptions(6 * 60 + 30, 15 * 60);

export default function CheckoutPage() {
  const items = useCart((s) => s.items);
  const subtotal = useCart(selectSubtotalCents);
  const t = useT();

  const settings = useSettings(); // live Admin → Settings values; null until loaded
  const depositPct = settings?.depositPct;
  // A deposit % of 0 turns deposits off: the option next to "pay in full" becomes
  // "reserve now, pay on delivery" (nothing charged online) instead of a deposit.
  const payLaterMode = depositPct === 0 ? "RESERVE" : "DEPOSIT";
  const [selectedDate, setSelectedDate] = useState(null);
  const [availStatus, setAvailStatus] = useState("idle");
  const [avail, setAvail] = useState(null);
  const [availError, setAvailError] = useState(null);
  const [paymentMode, setPaymentMode] = useState("FULL");
  const [confirmingReserve, setConfirmingReserve] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [quote, setQuote] = useState(null);
  const [quoteStatus, setQuoteStatus] = useState("idle"); // idle | loading | loaded | error
  const [discountInput, setDiscountInput] = useState("");
  const [discount, setDiscount] = useState(null); // { code, discountCents, kind, value }
  const [discountStatus, setDiscountStatus] = useState("idle"); // idle | loading | applied | error
  const [discountError, setDiscountError] = useState(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    street: "",
    unit: "",
    city: "",
    state: "FL",
    zip: "",
    notes: "",
    dropoffLatest: "12:00",
    pickupEarliest: "06:30",
    pickupSameDay: false,
  });
  const update = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const updateZip = (e) =>
    setForm((f) => ({ ...f, zip: e.target.value.replace(/\D/g, "").slice(0, 5) }));
  const updateState = (e) =>
    setForm((f) => ({ ...f, state: e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 2) }));

  // GA4 funnel: once per visit to checkout with something in the cart.
  const beganCheckout = useRef(false);
  useEffect(() => {
    if (beganCheckout.current || items.length === 0) return;
    beganCheckout.current = true;
    trackBeginCheckout(items, subtotal);
  }, [items, subtotal]);

  // GA4 funnel steps and errors, each sent at most once per visit to checkout.
  const sentEvents = useRef(new Set());
  const once = (key, send) => {
    if (sentEvents.current.has(key)) return;
    sentEvents.current.add(key);
    send();
  };
  const step = (name, extra) => once(name, () => trackCheckoutStep(name, items, subtotal, extra));
  const fail = (reason) => once(`error:${reason}`, () => trackCheckoutError(reason));

  const contactOk = EMAIL_RE.test(form.email.trim()) || hasPhone(form.phone);
  useEffect(() => {
    if (contactOk) step("add_contact_info");
  }, [contactOk]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (quoteStatus === "loaded" && quote?.serviceable) step("add_shipping_info");
    else if (quoteStatus === "loaded" && quote) fail(quote.reason === "too_far" ? "out_of_area" : "address_error");
    else if (quoteStatus === "error") fail("address_error");
  }, [quoteStatus, quote]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save the checkout as a lead once there's an email or phone, so the owner can
  // follow up if the customer doesn't finish. Debounced while they type.
  const selectedISO = selectedDate ? toISODate(selectedDate) : null;
  const cartKey = items.map((i) => `${i.kind}:${i.slug}:${i.quantity}`).join(",");
  useEffect(() => {
    if (!contactOk || items.length === 0) return;
    const timer = setTimeout(() => {
      saveLeadDraft({
        name: form.name,
        email: form.email,
        phone: form.phone,
        city: form.city,
        zip: form.zip,
        eventDate: selectedISO ?? undefined,
        lines: items.map((i) => ({ kind: i.kind, slug: i.slug, quantity: i.quantity })),
        clickId: getClickId(),
        utm: getUtm(),
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [contactOk, form.name, form.email, form.phone, form.city, form.zip, selectedISO, cartKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quote the delivery fee once the address is complete (debounced).
  useEffect(() => {
    const parts = { street: form.street, city: form.city, state: form.state, zip: form.zip };
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!(parts.street && parts.city && parts.state && /^\d{5}$/.test(parts.zip))) {
        setQuote(null);
        setQuoteStatus("idle");
        return;
      }
      setQuoteStatus("loading");
      try {
        const q = await fetchDeliveryQuote(parts);
        if (!cancelled) {
          setQuote(q);
          setQuoteStatus("loaded");
        }
      } catch {
        if (!cancelled) {
          setQuote(null);
          setQuoteStatus("error");
        }
      }
    }, 700);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.street, form.city, form.state, form.zip]);

  const handleSelectDate = (date) => {
    setSelectedDate(date ?? null);
    setSubmitError(null);
    if (!date) {
      setAvailStatus("idle");
      setAvail(null);
      return;
    }
    const iso = toISODate(date);
    setAvailStatus("loading");
    setAvailError(null);
    checkCartAvailability(iso, items)
      .then((result) => {
        setAvail(result);
        setAvailStatus("loaded");
        if (result.bookable) step("checkout_date_selected");
        else fail("date_unavailable");
      })
      .catch((err) => {
        setAvailError(err.message);
        setAvailStatus("error");
      });
  };

  if (items.length === 0) {
    return (
      <section className="checkout-page">
        <Container narrow>
          <SeoHead title="Checkout" path="/checkout" />
          <h1 className="checkout-page__title">{t("Checkout")}</h1>
          <p className="checkout-page__empty">
            {t("Your cart is empty.")} <Link to="/rentals">{t("Browse rentals")}</Link> {t("to get started.")}
          </p>
        </Container>
      </section>
    );
  }

  const deliverable = quoteStatus === "loaded" && quote?.serviceable;
  const deliveryFeeCents = deliverable ? quote.feeCents : 0;
  const discountCents = discount?.discountCents ?? 0;
  // Display only — the server recomputes all of these from DB prices at checkout.
  const smallOrderFeeCents = computeSmallOrderFee(subtotal, settings);
  const preTaxCents = Math.max(0, subtotal + deliveryFeeCents + smallOrderFeeCents - discountCents);
  // Sales tax rate comes with the delivery quote (it depends on the county).
  const taxRateBps = deliverable ? quote.taxRateBps : null;
  const taxCents = taxRateBps ? computeSalesTax(preTaxCents, taxRateBps) : 0;
  const totalCents = preTaxCents + taxCents;
  const depositCents = depositPct == null ? null : Math.round((totalCents * depositPct) / 100); // $0 when off
  const payNowCents = paymentMode === "FULL" ? totalCents : depositCents;
  const balanceCents = totalCents - payNowCents;
  const payLaterTitle =
    depositPct == null
      ? "…"
      : payLaterMode === "RESERVE"
        ? t("Reserve now, pay on delivery")
        : t("Pay {pct}% deposit now", { pct: depositPct });

  const applyDiscount = async () => {
    const code = discountInput.trim();
    if (!code) return;
    setDiscountStatus("loading");
    setDiscountError(null);
    try {
      const result = await fetchDiscountQuote({ code, subtotalCents: subtotal, deliveryFeeCents });
      if (!result.valid) fail("discount_invalid");
      if (result.valid) {
        setDiscount({ code, discountCents: result.discountCents, kind: result.kind, value: result.value });
        setDiscountStatus("applied");
      } else {
        setDiscount(null);
        setDiscountStatus("error");
        setDiscountError(
          result.reason === "already_used" ? t("That code has already been used.") : t("That code isn't valid.")
        );
      }
    } catch (err) {
      setDiscount(null);
      setDiscountStatus("error");
      setDiscountError(t(err.message || "Couldn't check that code."));
    }
  };

  const clearDiscount = () => {
    setDiscount(null);
    setDiscountStatus("idle");
    setDiscountError(null);
    setDiscountInput("");
  };

  const dateOk = availStatus === "loaded" && avail?.bookable;
  const zipOk = /^\d{5}$/.test(form.zip);
  const detailsOk =
    form.name &&
    form.email &&
    form.phone &&
    form.street &&
    form.city &&
    form.state &&
    zipOk &&
    form.dropoffLatest &&
    form.pickupEarliest;
  const canContinue = Boolean(selectedDate && dateOk && detailsOk && deliverable && !submitting);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canContinue) return;
    step("reserve_click", { payment_type: paymentMode });
    // A reservation books the date with nothing paid and no Stripe page to
    // review first, so the customer confirms it in a dialog before it's placed.
    if (paymentMode === "RESERVE") setConfirmingReserve(true);
    else placeBooking();
  };

  const placeBooking = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { url } = await startCheckout({
        eventDate: toISODate(selectedDate),
        lines: items.map((i) => ({ kind: i.kind, slug: i.slug, quantity: i.quantity })),
        customer: {
          name: form.name,
          email: form.email,
          phone: form.phone,
          street: form.street,
          unit: form.unit,
          city: form.city,
          state: form.state,
          zip: form.zip,
          notes: form.notes,
          dropoffLatest: form.dropoffLatest,
          pickupEarliest: form.pickupEarliest,
          pickupSameDay: form.pickupSameDay,
        },
        paymentMode,
        lang: t.lang,
        discountCode: discountStatus === "applied" ? discount?.code : undefined,
        clickId: getClickId(),
        leadId: getLeadId(),
      });
      rememberCustomerForConversion({ email: form.email, phone: form.phone });
      window.location.href = url; // Stripe Checkout, or straight to the success page for a reservation
    } catch (err) {
      setConfirmingReserve(false); // the error shows on the page, under the summary
      fail(err.status === 409 && err.shortfalls?.length ? "sold_out" : "submit_error");
      if (err.status === 409 && !err.shortfalls?.length && discountStatus === "applied") {
        // Someone else claimed the code between preview and submit — drop it
        // so the customer isn't stuck retrying with a now-dead code.
        clearDiscount();
        setSubmitError(t(err.message));
      } else if (err.status === 409) {
        // Re-check so the calendar feedback updates. This clears submitError,
        // so it has to run before the message is set.
        handleSelectDate(selectedDate);
        setSubmitError(
          err.shortfalls?.length
            ? t("No longer available for this date: {items}. Please pick another date or reduce quantities.", {
                items: err.shortfalls.map((s) => t(s.name)).join(", "),
              })
            : t(err.message)
        );
      } else {
        setSubmitError(t(err.message || "Something went wrong. Please try again."));
      }
      setSubmitting(false);
    }
  };

  return (
    <section className="checkout-page">
      <Container>
        <SeoHead title="Checkout" description="Book your event rentals online." path="/checkout" />
        <h1 className="checkout-page__title">{t("Checkout")}</h1>

        <section className="checkout-notice" role="note" aria-labelledby="checkout-notice-title">
          <div className="checkout-notice__head">
            <svg
              className="checkout-notice__icon"
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11.5v4.5" />
              <path d="M12 7.75h.01" />
            </svg>
            <h2 id="checkout-notice-title" className="checkout-notice__title">
              {t(checkoutNotice.title)}
            </h2>
          </div>
          {checkoutNotice.intro && <p className="checkout-notice__intro">{t(checkoutNotice.intro)}</p>}
          <ul className="checkout-notice__list">
            {checkoutNotice.points.map((point, i) => (
              <li key={i}>{settingsCopy(t.copy(point), settings)}</li>
            ))}
          </ul>
        </section>

        <form className="checkout-grid" onSubmit={handleSubmit}>
          <div className="checkout-main">
            {/* Step 1 — date */}
            <div className="checkout-section">
              <h2 className="checkout-section__title">{t("Choose your event date")}</h2>
              <DayPicker
                mode="single"
                selected={selectedDate}
                onSelect={handleSelectDate}
                disabled={{ before: startOfToday() }}
                weekStartsOn={0}
                locale={t.lang === "es" ? dayPickerEs : undefined}
              />
              <div className="checkout-avail" role="status" aria-live="polite">
                {availStatus === "loading" && <p>{t("Checking availability…")}</p>}
                {availStatus === "error" && <p className="checkout-avail--bad">{t(availError)}</p>}
                {availStatus === "loaded" &&
                  avail &&
                  (avail.bookable ? (
                    <p className="checkout-avail--good">
                      {t("Everything in your cart is available on {date}.", { date: formatDateLong(avail.date, t.lang) })}
                    </p>
                  ) : (
                    <div className="checkout-avail--bad">
                      {!avail.dayBookable ? (
                        <p>
                          {t("{date} is unavailable for delivery. Please choose another date.", {
                            date: formatDateLong(avail.date, t.lang),
                          })}
                        </p>
                      ) : (
                        <>
                          <p>
                            {t("Some items aren’t available on {date} in the quantity you selected. Try another date, reduce quantities, or call us.", {
                              date: formatDateLong(avail.date, t.lang),
                            })}
                          </p>
                          <ul>
                            {avail.lines
                              .filter((l) => !l.ok)
                              .map((l) => (
                                <li key={l.slug}>{t(l.name)}</li>
                              ))}
                          </ul>
                        </>
                      )}
                    </div>
                  ))}
              </div>
            </div>

            {/* Step 2 — delivery windows */}
            <div className="checkout-section">
              <h2 className="checkout-section__title">{t("Delivery & pickup")}</h2>
              <p className="checkout-hint">
                {t("What is the latest you need us to be there by and what is the earliest we can come and pick up your equipment? These are preferences,")}{" "}
                <strong>{t("we’ll call to confirm exact times")}</strong>.
              </p>
              <div className="checkout-fields">
                <label className="checkout-field">
                  <span>{t("Latest drop-off time needed")}</span>
                  <select value={form.dropoffLatest} onChange={update("dropoffLatest")} required>
                    {DROPOFF_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="checkout-field">
                  <span>{t("Earliest pickup time")}</span>
                  <select value={form.pickupEarliest} onChange={update("pickupEarliest")} required>
                    {PICKUP_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="checkout-checkbox">
                <input type="checkbox" checked={form.pickupSameDay} onChange={update("pickupSameDay")} />
                <span>{t("Same-day pickup if possible (6-8 PM)")}</span>
              </label>
            </div>

            {/* Step 3 — details */}
            <div className="checkout-section">
              <h2 className="checkout-section__title">{t("Your details")}</h2>
              <div className="checkout-fields">
                <label className="checkout-field checkout-field--wide">
                  <span>{t("Full name")}</span>
                  <input type="text" autoComplete="name" value={form.name} onChange={update("name")} required />
                </label>
                <label className="checkout-field">
                  <span>{t("Email")}</span>
                  <input type="email" autoComplete="email" value={form.email} onChange={update("email")} required />
                </label>
                <label className="checkout-field">
                  <span>{t("Phone")}</span>
                  <input type="tel" autoComplete="tel" value={form.phone} onChange={update("phone")} required />
                </label>
                <p className="checkout-hint checkout-field--wide">
                  {t("We save your details as you go, so if you don’t finish booking we may reach out to help.")}
                </p>
                <label className="checkout-field checkout-field--wide">
                  <span>{t("Street address")}</span>
                  <input type="text" autoComplete="address-line1" value={form.street} onChange={update("street")} required />
                </label>
                <label className="checkout-field">
                  <span>
                    {t("Apt / Unit")} <span className="checkout-optional">{t("(optional)")}</span>
                  </span>
                  <input type="text" autoComplete="address-line2" value={form.unit} onChange={update("unit")} />
                </label>
                <label className="checkout-field">
                  <span>{t("City")}</span>
                  <input
                    type="text"
                    list="service-cities"
                    autoComplete="address-level2"
                    value={form.city}
                    onChange={update("city")}
                    required
                  />
                  <datalist id="service-cities">
                    {business.serviceAreas.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
                <label className="checkout-field">
                  <span>{t("State")}</span>
                  <input type="text" autoComplete="address-level1" maxLength={2} value={form.state} onChange={updateState} required />
                </label>
                <label className="checkout-field">
                  <span>{t("ZIP code")}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={5}
                    value={form.zip}
                    onChange={updateZip}
                    aria-invalid={form.zip !== "" && !zipOk}
                    required
                  />
                  {form.zip !== "" && !zipOk && (
                    <span className="checkout-field__error">{t("Enter a 5-digit ZIP.")}</span>
                  )}
                </label>
                <label className="checkout-field checkout-field--wide">
                  <span>
                    {t("Delivery notes")} <span className="checkout-optional">{t("(optional)")}</span>
                  </span>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={update("notes")}
                    placeholder=""
                  />
                </label>
              </div>
            </div>

            {/* Step 4 — payment option */}
            <div className="checkout-section">
              <h2 className="checkout-section__title">{t("Payment")}</h2>
              <div className="checkout-payopts">
                <label className={`checkout-payopt ${paymentMode === "FULL" ? "is-selected" : ""}`}>
                  <input
                    type="radio"
                    name="paymentMode"
                    value="FULL"
                    checked={paymentMode === "FULL"}
                    onChange={() => setPaymentMode("FULL")}
                  />
                  <span className="checkout-payopt__title">{t("Pay in full now")}</span>
                  <span className="checkout-payopt__amount">{formatCents(totalCents)}</span>
                </label>
                <label className={`checkout-payopt ${paymentMode === payLaterMode ? "is-selected" : ""}`}>
                  <input
                    type="radio"
                    name="paymentMode"
                    value={payLaterMode}
                    checked={paymentMode === payLaterMode}
                    onChange={() => setPaymentMode(payLaterMode)}
                    disabled={depositPct == null}
                  />
                  <span className="checkout-payopt__title">{payLaterTitle}</span>
                  <span className="checkout-payopt__amount">
                    {depositCents == null ? "…" : formatCents(depositCents)}
                  </span>
                  <span className="checkout-payopt__sub">
                    {depositCents == null
                      ? "…"
                      : t("{amount} balance collected on delivery", { amount: formatCents(totalCents - depositCents) })}
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Summary */}
          <aside className="checkout-summary">
            <h2 className="checkout-summary__title">{t("Order summary")}</h2>
            <ul className="checkout-summary__list">
              {items.map((i) => (
                <li key={`${i.kind}:${i.slug}`}>
                  <span className="checkout-summary__item">
                    <span className="checkout-summary__item-name">{t(i.name)}</span>
                    <span className="checkout-summary__item-calc">
                      {i.quantity} × {formatCents(i.unitPriceCents)}
                    </span>
                  </span>
                  <span>{formatCents(i.unitPriceCents * i.quantity)}</span>
                </li>
              ))}
            </ul>

            <div className="checkout-summary__lines">
              <div className="checkout-summary__line">
                <span>{t("Subtotal")}</span>
                <span>{formatCents(subtotal)}</span>
              </div>
              <div className="checkout-summary__line">
                <span>{t("Delivery")}</span>
                <span>
                  {quoteStatus === "idle" && <span className="checkout-summary__muted">{t("enter address")}</span>}
                  {quoteStatus === "loading" && <span className="checkout-summary__muted">{t("calculating…")}</span>}
                  {quoteStatus === "error" && <span className="checkout-avail--bad">{t("check address")}</span>}
                  {quoteStatus === "loaded" &&
                    (quote?.serviceable ? (
                      deliveryFeeCents === 0 ? t("Free") : formatCents(deliveryFeeCents)
                    ) : (
                      <span className="checkout-avail--bad">{t("call us")}</span>
                    ))}
                </span>
              </div>
              {smallOrderFeeCents > 0 && (
                <div className="checkout-summary__line">
                  <span>{t("Small order fee")}</span>
                  <span>{formatCents(smallOrderFeeCents)}</span>
                </div>
              )}
            </div>

            {quoteStatus === "loaded" && quote && !quote.serviceable && (
              <p className="checkout-summary__error">
                {quote.reason === "too_far"
                  ? t("That address is outside our delivery area. Please call {phone} to book.", { phone: business.phone })
                  : t("We couldn't verify that address. Please double-check it, or call us to book.")}
              </p>
            )}
            {quoteStatus === "error" && (
              <p className="checkout-summary__error">
                {t("Couldn't check delivery for that address. Please verify it or call us.")}
              </p>
            )}

            <div className="checkout-summary__discount">
              {discountStatus === "applied" && discount ? (
                <div className="checkout-summary__line">
                  <span>{t("Discount ({code})", { code: discount.code })}</span>
                  <span>
                    −{formatCents(discountCents)}{" "}
                    <button type="button" className="checkout-summary__discount-remove" onClick={clearDiscount}>
                      {t("remove")}
                    </button>
                  </span>
                </div>
              ) : (
                <div className="checkout-summary__discount-form">
                  <input
                    type="text"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value.toUpperCase())}
                    placeholder={t("Discount code")}
                    disabled={discountStatus === "loading"}
                  />
                  <button
                    type="button"
                    className="checkout-summary__discount-apply"
                    onClick={applyDiscount}
                    disabled={!discountInput.trim() || discountStatus === "loading"}
                  >
                    {discountStatus === "loading" ? t("Checking…") : t("Apply")}
                  </button>
                </div>
              )}
              {discountStatus === "error" && discountError && (
                <p className="checkout-summary__error">{discountError}</p>
              )}
            </div>

            {taxRateBps ? (
              <div className="checkout-summary__line">
                <span>{t("Sales tax ({rate})", { rate: formatTaxRate(taxRateBps) })}</span>
                <span>{formatCents(taxCents)}</span>
              </div>
            ) : (
              <div className="checkout-summary__line">
                <span>{t("Sales tax")}</span>
                <span className="checkout-summary__muted">{t("enter address")}</span>
              </div>
            )}

            <div className="checkout-summary__row">
              <span>{t("Due now")}</span>
              <span className="checkout-summary__amount">{formatCents(payNowCents)}</span>
            </div>
            {balanceCents > 0 && (
              <p className="checkout-summary__note">
                {t("{amount} balance collected on delivery.", { amount: formatCents(balanceCents) })}
              </p>
            )}

            {submitError && <p className="checkout-summary__error">{submitError}</p>}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="checkout-summary__cta"
              disabled={!canContinue}
            >
              {paymentMode === "RESERVE"
                ? submitting ? t("Reserving…") : t("Reserve my date")
                : submitting ? t("Redirecting…") : t("Continue to payment")}
            </Button>
            <p className="checkout-summary__legal">
              {t("By booking you agree to our")} <Link to="/privacy">{t("Privacy Policy")}</Link>.
            </p>
            {!canContinue && !submitting && (
              <p className="checkout-summary__hint">
                {t("Pick an available date and fill in your details to continue.")}
              </p>
            )}
            <Link to="/cart" className="checkout-summary__back">
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
                <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t("Back to cart")}
            </Link>
          </aside>
        </form>

        <ConfirmDialog
          open={confirmingReserve}
          title={t("Confirm your reservation")}
          confirmLabel={submitting ? t("Reserving…") : t("Confirm reservation")}
          cancelLabel={t("Go back")}
          busy={submitting}
          onConfirm={placeBooking}
          onCancel={() => setConfirmingReserve(false)}
        >
          <p>
            {t("You’re booking your rentals for")}{" "}
            <strong>{selectedDate ? formatDateLong(toISODate(selectedDate), t.lang) : ""}</strong>
            {t(", delivered to")} {form.unit ? `${form.street}, ${form.unit}` : form.street}, {form.city}.
          </p>
          <p>
            {t("Nothing is charged now.")} <strong>{formatCents(totalCents)}</strong>{" "}
            {t("is due on delivery, and we’ll call you to confirm delivery and pickup times.")}
          </p>
        </ConfirmDialog>
      </Container>
    </section>
  );
}
