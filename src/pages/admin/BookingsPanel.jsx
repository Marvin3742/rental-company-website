import { useCallback, useEffect, useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { es as dayPickerEs } from "react-day-picker/locale";
import { listBookings, patchBooking, deleteBooking } from "../../lib/admin";
import { formatCents } from "../../lib/format";
import { formatDateLong, toISODate } from "../../lib/availability";
import { business } from "../../data/content";
import ManualBookingForm from "./ManualBookingForm";
import { useAdmin } from "./adminContext";

/** "YYYY-MM-DD" → local Date at midnight (matches how the checkout picker works). */
const isoToLocalDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const STATUSES = ["", "PENDING", "UPCOMING", "COMPLETED", "CANCELLED", "EXPIRED"];

// "HH:MM" (24h) → "H:MM AM/PM".
const fmtTime = (t) => {
  if (!/^\d{1,2}:\d{2}$/.test(String(t || ""))) return "—";
  const [h, m] = t.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

// ISO timestamp → "Jul 1, 2026, 2:30 PM" (when the booking was placed).
const fmtBookedAt = (iso, locale) =>
  new Date(iso).toLocaleString(locale === "es" ? "es-US" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export default function BookingsPanel() {
  const { t, fmtDate, canEdit, locale } = useAdmin();
  const [status, setStatus] = useState(""); // "" = All
  const [city, setCity] = useState(""); // "" = All cities
  const [ref, setRef] = useState(""); // booking reference search
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDay, setSelectedDay] = useState(undefined); // calendar day filter

  const searchingRef = Boolean(ref.trim());

  // Dates that have at least one booking, for highlighting on the calendar.
  const bookedDates = useMemo(
    () =>
      [...new Set(bookings.map((b) => b.eventDate).filter(Boolean))].map(
        isoToLocalDate
      ),
    [bookings]
  );

  // Sort by event date: the "Upcoming" status view shows soonest events first
  // (ascending); every other view shows the most recent event date first
  // (descending), with the most recently placed booking breaking ties. The API
  // already returns this order; re-sorting here keeps it true after manual adds
  // / in-place edits.
  const upcomingView = status === "UPCOMING" && !searchingRef;
  const sortedBookings = useMemo(
    () =>
      [...bookings].sort((a, b) => {
        const byDate = a.eventDate.localeCompare(b.eventDate);
        if (byDate !== 0) return upcomingView ? byDate : -byDate;
        return new Date(b.createdAt) - new Date(a.createdAt);
      }),
    [bookings, upcomingView]
  );

  const selectedISO = selectedDay ? toISODate(selectedDay) : "";
  const visibleBookings = selectedISO
    ? sortedBookings.filter((b) => b.eventDate === selectedISO)
    : sortedBookings;

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listBookings({ status, city: city.trim(), ref: ref.trim() })
      .then(setBookings)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [status, city, ref]);

  useEffect(() => {
    // Debounced so typing in the city filter doesn't fire a request per keystroke.
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const replace = (updated) =>
    setBookings((list) => list.map((b) => (b.id === updated.id ? updated : b)));

  const addManual = (created) => setBookings((list) => [created, ...list]);

  const remove = (id) => setBookings((list) => list.filter((b) => b.id !== id));

  return (
    <section className="admin-panel">
      {canEdit && <ManualBookingForm onCreated={addManual} />}

      <div className="admin-panel__bar">
        <h2 className="admin-panel__title">
          {t("Bookings")}
          {!loading && !error && (
            <span className="admin-panel__count" title={t("Bookings shown")}>
              {visibleBookings.length}
            </span>
          )}
        </h2>
        <div className="admin-panel__controls">
          <label>
            {t("Reference")}{" "}
            <input
              type="text"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder={t("paste booking ref")}
            />
          </label>
          {searchingRef && (
            <button type="button" className="admin-btn admin-btn--ghost" onClick={() => setRef("")}>
              {t("Clear ref")}
            </button>
          )}
          <label>
            {t("Status")}{" "}
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              disabled={searchingRef}
              title={searchingRef ? t("Cleared while searching by reference") : undefined}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s ? t(s) : t("All")}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("City")}{" "}
            <input
              type="text"
              list="admin-city-options"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t("All cities")}
              disabled={searchingRef}
            />
            <datalist id="admin-city-options">
              {business.serviceAreas.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          {city && !searchingRef && (
            <button type="button" className="admin-btn admin-btn--ghost" onClick={() => setCity("")}>
              {t("Clear")}
            </button>
          )}
          <button type="button" className="admin-btn" onClick={load}>
            {t("Refresh")}
          </button>
        </div>
      </div>

      <div className="admin-bookings-layout">
        <div className="admin-bookings-main">
          {loading && <p className="admin-muted">{t("Loading…")}</p>}
          {error && <p className="admin-error">{error}</p>}
          {!loading && !error && bookings.length === 0 && (
            <p className="admin-muted">{t("No bookings.")}</p>
          )}
          {!loading && !error && bookings.length > 0 && visibleBookings.length === 0 && (
            <p className="admin-muted">{t("No bookings on {date}.", { date: fmtDate(selectedISO) })}</p>
          )}

          <div className="admin-bookings">
            {visibleBookings.map((b) => (
              <BookingCard key={b.id} booking={b} onUpdated={replace} onDeleted={remove} />
            ))}
          </div>
        </div>

        <aside className="admin-cal">
          <h3 className="admin-cal__title">{t("Calendar")}</h3>
          <DayPicker
            locale={locale === "es" ? dayPickerEs : undefined}
            mode="single"
            selected={selectedDay}
            onSelect={setSelectedDay}
            modifiers={{ booked: bookedDates }}
            modifiersClassNames={{ booked: "admin-cal__booked" }}
            weekStartsOn={0}
          />
          {selectedISO ? (
            <div className="admin-cal__selected">
              <span>{t("Showing {date}", { date: fmtDate(selectedISO) })}</span>
              <button
                type="button"
                className="admin-btn admin-btn--ghost"
                onClick={() => setSelectedDay(undefined)}
              >
                {t("Show all dates")}
              </button>
            </div>
          ) : (
            <p className="admin-cal__legend">
              <span className="admin-cal__legend-swatch" aria-hidden="true" />
              {t("Dates with bookings")}
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}

function BookingCard({ booking: b, onUpdated, onDeleted }) {
  const { t, fmtDate, canEdit, locale } = useAdmin();
  const [editingTimes, setEditingTimes] = useState(false);
  const [dropoff, setDropoff] = useState(b.dropoffLatestTime || "09:00");
  const [pickup, setPickup] = useState(b.pickupEarliestTime || "11:00");
  const [sameDay, setSameDay] = useState(b.pickupSameDay);
  const [method, setMethod] = useState("cash");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState(b.adminNote || "");
  const [noteSaved, setNoteSaved] = useState(false);
  const [sent, setSent] = useState(false);

  const noteDirty = note.trim() !== (b.adminNote || "");

  const copyRef = async () => {
    try {
      await navigator.clipboard.writeText(b.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard unavailable (e.g. non-HTTPS) — ignore */
    }
  };

  const act = async (body) => {
    setBusy(true);
    setErr(null);
    try {
      const updated = await patchBooking({ id: b.id, ...body });
      onUpdated(updated);
      setEditingTimes(false);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveNote = async () => {
    setBusy(true);
    setErr(null);
    try {
      const updated = await patchBooking({ id: b.id, action: "saveNote", note });
      onUpdated(updated);
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 1400);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const sendConfirmation = async () => {
    setBusy(true);
    setErr(null);
    try {
      await patchBooking({ id: b.id, action: "sendConfirmation" });
      setSent(true);
      setTimeout(() => setSent(false), 2000);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const removeBooking = async () => {
    setBusy(true);
    setErr(null);
    try {
      await deleteBooking(b.id);
      onDeleted(b.id);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const canCancel = !["CANCELLED", "COMPLETED", "EXPIRED"].includes(b.status);
  const canEmail = ["UPCOMING", "COMPLETED"].includes(b.status);

  return (
    <article className="admin-booking">
      <div className="admin-booking__head">
        <div>
          <div className="admin-booking__date">{t("Event: {date}", { date: fmtDate(b.eventDate) })}</div>
          <div className="admin-booking__customer">
            {b.customerName} · {b.customerPhone} · {b.customerEmail}
          </div>
          <div className="admin-booking__booked">{t("Booked {when}", { when: fmtBookedAt(b.createdAt, locale) })}</div>
          <div className="admin-booking__ref">
            {t("Ref:")}{" "}
            <button
              type="button"
              className="admin-booking__ref-btn"
              onClick={copyRef}
              title={t("Copy booking reference")}
            >
              <code>{b.id}</code>
              <span className="admin-booking__ref-action">{copied ? t("copied") : t("copy")}</span>
            </button>
          </div>
        </div>
        <div className="admin-booking__badges">
          {b.source === "MANUAL" && <span className="admin-chip admin-chip--manual">{t("Manual")}</span>}
          <span className={`admin-status admin-status--${b.status.toLowerCase()}`}>{t(b.status)}</span>
        </div>
      </div>

      <div className="admin-booking__grid">
        <div>
          <h4>{t("Items")}</h4>
          <ul className="admin-booking__items">
            {b.lines.map((l, i) => (
              <li key={i}>
                {l.quantity} × {l.name}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>{t("Delivery")}</h4>
          <address className="admin-booking__address">{b.deliveryAddress}</address>
          <div className="admin-booking__times">
            {t("Drop-off by {dropoff}, pickup from {pickup}", { dropoff: fmtTime(b.dropoffLatestTime), pickup: fmtTime(b.pickupEarliestTime) })}
            {b.pickupSameDay ? ` ${t("(same day ok)")}` : ""}{" "}
            {b.timesConfirmed ? <span className="admin-chip">{t("times confirmed")}</span> : <span className="admin-chip admin-chip--warn">{t("unconfirmed")}</span>}
          </div>
        </div>
        <div>
          <h4>{t("Payment")}</h4>
          <div className="admin-booking__pay">
            {/* DEPOSIT with nothing paid = a no-deposit reservation (or an unpaid manual booking). */}
            {b.paymentMode === "FULL" ? t("Full") : b.amountPaidCents > 0 ? t("Deposit") : t("Pay on delivery")} · {t("total")}{" "}
            {formatCents(b.totalCents)}
            {b.smallOrderFeeCents > 0 ? t(", incl. {fee} small-order fee", { fee: formatCents(b.smallOrderFeeCents) }) : ""}
            {b.discountCents > 0 ? t(" after {amount} off", { amount: formatCents(b.discountCents) }) : ""}
            {/* Web bookings: totalCents excludes tax (taxCents is stored beside it).
                Manual bookings: tax is folded into totalCents up front — don't double-count it. */}
            {b.source === "WEB" && b.taxCents ? t(" (+{tax} tax)", { tax: formatCents(b.taxCents) }) : ""}
            <br />
            {t("Paid {amount}", { amount: formatCents(b.amountPaidCents) })}
            {b.paymentMethod ? ` (${b.paymentMethod})` : ""}
            {b.balanceDueCents > 0 ? (
              <>
                {" · "}
                <strong>{t("balance due {amount}", { amount: formatCents(b.balanceDueCents) })}</strong>
              </>
            ) : (
              <> · {t("paid in full")}{b.balanceCollectedMethod ? ` (${b.balanceCollectedMethod})` : ""}</>
            )}
          </div>
          {b.clickId && (
            <div className="admin-booking__click admin-muted">
              {t("Came from a Google ad")} ({b.clickIdType}): <code>{b.clickId}</code>
            </div>
          )}
        </div>
      </div>

      {!canEdit ? (
        b.adminNote && (
          <div className="admin-booking__note">
            <h4>{t("Internal note")}</h4>
            <p>{b.adminNote}</p>
          </div>
        )
      ) : (
      <div className="admin-booking__note">
        <label htmlFor={`note-${b.id}`}>Internal note</label>
        <textarea
          id={`note-${b.id}`}
          className="admin-booking__note-input"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder=""
        />
        <div className="admin-booking__note-actions">
          <button type="button" className="admin-btn" disabled={busy || !noteDirty} onClick={saveNote}>
            {noteDirty ? "Save note" : "Saved"}
          </button>
          {noteSaved && <span className="admin-chip">saved</span>}
        </div>
      </div>
      )}

      {err && <p className="admin-error">{err}</p>}

      {canEdit && (
      <div className="admin-booking__actions">
        {!editingTimes ? (
          <button type="button" className="admin-btn" onClick={() => setEditingTimes(true)} disabled={busy}>
            Set / confirm times
          </button>
        ) : (
          <div className="admin-inline">
            <label>
              Drop-off <input type="time" value={dropoff} onChange={(e) => setDropoff(e.target.value)} />
            </label>
            <label>
              Pickup <input type="time" value={pickup} onChange={(e) => setPickup(e.target.value)} />
            </label>
            <label className="admin-inline__check">
              <input type="checkbox" checked={sameDay} onChange={(e) => setSameDay(e.target.checked)} /> same-day ok
            </label>
            <button
              type="button"
              className="admin-btn admin-btn--primary"
              disabled={busy}
              onClick={() =>
                act({ action: "confirmTimes", dropoffLatestTime: dropoff, pickupEarliestTime: pickup, pickupSameDay: sameDay })
              }
            >
              Save
            </button>
            <button type="button" className="admin-btn admin-btn--ghost" onClick={() => setEditingTimes(false)}>
              Cancel
            </button>
          </div>
        )}

        {b.balanceDueCents > 0 && (
          <div className="admin-inline">
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="zelle">Zelle</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>
            <button type="button" className="admin-btn" disabled={busy} onClick={() => act({ action: "recordBalance", method })}>
              Record balance collected
            </button>
          </div>
        )}

        {canEmail && (
          <button
            type="button"
            className="admin-btn"
            disabled={busy}
            title={`Email the booking confirmation to ${b.customerEmail}`}
            onClick={() => {
              if (confirm(`Email the booking confirmation to ${b.customerEmail}?`)) sendConfirmation();
            }}
          >
            {sent ? "Sent ✓" : "Send confirmation email"}
          </button>
        )}

        {b.status === "UPCOMING" && (
          <button type="button" className="admin-btn" disabled={busy} onClick={() => act({ action: "complete" })}>
            Mark completed
          </button>
        )}
        {canCancel && (
          <button
            type="button"
            className="admin-btn admin-btn--danger"
            disabled={busy}
            onClick={() => {
              if (confirm("Cancel this booking and release its inventory?")) act({ action: "cancel" });
            }}
          >
            Cancel
          </button>
        )}
        {/* Only cancelled bookings can be deleted — cancel first, then delete. */}
        {b.status === "CANCELLED" && (
          <button
            type="button"
            className="admin-btn admin-btn--danger"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  `Permanently delete ${b.customerName}'s cancelled booking for ${formatDateLong(b.eventDate)}? This can't be undone.`
                )
              )
                removeBooking();
            }}
          >
            Delete
          </button>
        )}
      </div>
      )}
    </article>
  );
}
