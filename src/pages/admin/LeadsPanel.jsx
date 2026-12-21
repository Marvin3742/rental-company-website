import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { listLeads, listCustomers, listAdsConversions, patchLead, deleteLead } from "../../lib/admin";
import { formatCents, telHref } from "../../lib/format";
import { formatDateLong } from "../../lib/availability";
import ManualBookingForm from "./ManualBookingForm";

const STATUS_LABELS = { NEW: "New", CONTACTED: "Contacted", OFFERED: "Offered discount", WON: "Won", LOST: "Lost" };
const CONVERSION_NAME_KEY = "solimar_ads_offline_conversion_name";

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const daysUntil = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${todayISO()}T00:00:00`)) / 86400000);
const fmtWhen = (iso) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const fromAds = (l) => Boolean(l.clickId) || l.utmMedium === "cpc";
const isOpen = (l) => !l.booked && l.status !== "WON" && l.status !== "LOST";
const firstName = (name) => (name || "").trim().split(/\s+/)[0] || "there";

function emailHref(lead) {
  const items = lead.cart.map((i) => `${i.quantity} × ${i.name}`).join(", ");
  const when = lead.eventDate ? ` for ${formatDateLong(lead.eventDate)}` : "";
  const body =
    `Hi ${firstName(lead.name)},\n\n` +
    `This is Solimar Event Rentals. I saw you were putting together a rental${when}` +
    (items ? ` (${items})` : "") +
    `. I'd be happy to answer any questions or help you finish your booking.\n\n` +
    `Thanks,\nSolimar Event Rentals`;
  return `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent("Your Solimar Event Rentals quote")}&body=${encodeURIComponent(body)}`;
}

export default function LeadsPanel() {
  const [view, setView] = useState("leads"); // leads | customers | conversions
  return (
    <section className="admin-panel">
      <div className="admin-panel__bar">
        <h2 className="admin-panel__title">Leads</h2>
        <div className="admin-panel__controls">
          {[
            ["leads", "Leads"],
            ["customers", "Customers"],
            ["conversions", "Ads conversions"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`admin-btn ${view === id ? "admin-btn--primary" : ""}`}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {view === "leads" && <LeadsList />}
      {view === "customers" && <CustomersList />}
      {view === "conversions" && <ConversionsList />}
    </section>
  );
}

// ─── Leads ──────────────────────────────────────────────────────────────────

function LeadsList() {
  const [leads, setLeads] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("open"); // open | booked | lost | all
  const [adsOnly, setAdsOnly] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const load = useCallback(() => {
    listLeads().then(setLeads).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const replace = (updated) => setLeads((list) => list.map((l) => (l.id === updated.id ? updated : l)));
  const remove = (id) => setLeads((list) => list.filter((l) => l.id !== id));

  const visible = useMemo(() => {
    if (!leads) return [];
    const today = todayISO();
    const rows = leads.filter((l) => {
      if (filter === "open" && !isOpen(l)) return false;
      if (filter === "booked" && !(l.booked || l.status === "WON")) return false;
      if (filter === "lost" && l.status !== "LOST") return false;
      if (adsOnly && !fromAds(l)) return false;
      if (!showPast && filter === "open" && l.eventDate && l.eventDate < today) return false;
      return true;
    });
    // Open leads: soonest event first (most urgent); others: latest activity first.
    if (filter === "open") {
      rows.sort((a, b) => (a.eventDate ?? "9999").localeCompare(b.eventDate ?? "9999") || b.lastSeenAt.localeCompare(a.lastSeenAt));
    }
    return rows;
  }, [leads, filter, adsOnly, showPast]);

  return (
    <>
      <p className="admin-muted">
        Customers who typed an email or phone at checkout. A lead is marked booked automatically when they finish
        booking, or when you convert it to a manual booking.
      </p>
      <div className="admin-panel__controls admin-leads__filters">
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="open">Open</option>
          <option value="booked">Booked</option>
          <option value="lost">Lost</option>
          <option value="all">All</option>
        </select>
        <label className="admin-inline__check">
          <input type="checkbox" checked={adsOnly} onChange={(e) => setAdsOnly(e.target.checked)} />
          From Google Ads only
        </label>
        {filter === "open" && (
          <label className="admin-inline__check">
            <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
            Include past event dates
          </label>
        )}
        <span className="admin-panel__count">{leads ? `${visible.length} shown` : ""}</span>
      </div>
      {error && <p className="admin-error">{error}</p>}
      {leads === null && !error && <p className="admin-muted">Loading…</p>}
      {leads && visible.length === 0 && <p className="admin-muted">No leads here yet.</p>}
      <div className="admin-bookings">
        {visible.map((l) => (
          <LeadCard key={l.id} lead={l} onChange={replace} onRemoved={remove} onBooked={load} />
        ))}
      </div>
    </>
  );
}

function LeadCard({ lead, onChange, onRemoved, onBooked }) {
  const [note, setNote] = useState("");
  const [code, setCode] = useState({ kind: "PERCENT", value: "10" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [converting, setConverting] = useState(false);

  const run = async (body) => {
    setBusy(true);
    setErr(null);
    try {
      onChange(await patchLead({ id: lead.id, ...body }));
      return true;
    } catch (e) {
      setErr(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addNote = async (e) => {
    e.preventDefault();
    if (note.trim() && (await run({ action: "addNote", body: note }))) setNote("");
  };

  const createCode = () => {
    const value = code.kind === "PERCENT" ? parseInt(code.value, 10) : Math.round(parseFloat(code.value || "0") * 100);
    run({ action: "createCode", kind: code.kind, value });
  };

  const remove = async () => {
    if (!confirm("Delete this lead and its notes?")) return;
    try {
      await deleteLead(lead.id);
      onRemoved(lead.id);
    } catch (e) {
      setErr(e.message);
    }
  };

  const days = lead.eventDate ? daysUntil(lead.eventDate) : null;
  const digits = (lead.phone || "").replace(/\D/g, "").slice(-10);
  const lastCode = lead.notes.map((n) => n.body.match(/discount code (\S+)/)?.[1]).find(Boolean);

  return (
    <article className="admin-booking">
      <div className="admin-booking__head">
        <div>
          <div className="admin-booking__date">
            {lead.eventDate ? `Event: ${formatDateLong(lead.eventDate)}` : "No event date yet"}
            {days != null && days >= 0 && days <= 14 && (
              <span className="admin-chip admin-chip--warn admin-leads__soon">in {days} day{days === 1 ? "" : "s"}</span>
            )}
          </div>
          <div className="admin-booking__customer">
            <strong>{lead.name || "(no name)"}</strong>
            {lead.email && <> · {lead.email}</>}
            {lead.phone && <> · {lead.phone}</>}
          </div>
          <div className="admin-booking__booked">
            Last active {fmtWhen(lead.lastSeenAt)}
            {lead.city || lead.zip ? ` · ${[lead.city, lead.zip].filter(Boolean).join(" ")}` : ""}
          </div>
        </div>
        <div className="admin-booking__badges">
          {fromAds(lead) && <span className="admin-chip admin-chip--manual">Google Ads</span>}
          {lead.booked ? (
            <span className="admin-status admin-status--upcoming">Booked</span>
          ) : (
            <select value={lead.status} disabled={busy} onChange={(e) => run({ action: "setStatus", status: e.target.value })}>
              {Object.entries(STATUS_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="admin-booking__grid">
        <div>
          <h4>Cart · est. {formatCents(lead.estimatedCents)}</h4>
          {lead.cart.length === 0 ? (
            <p className="admin-muted">Empty</p>
          ) : (
            <ul className="admin-booking__items">
              {lead.cart.map((i) => (
                <li key={`${i.kind}:${i.slug}`}>
                  {i.quantity} × {i.name}
                  {i.unitPriceCents ? ` · ${formatCents(i.unitPriceCents * i.quantity)}` : ""}
                </li>
              ))}
            </ul>
          )}
          {lead.booking && !lead.booked && (
            <p className="admin-muted">Reached payment, booking {lead.booking.status.toLowerCase()}.</p>
          )}
          {(lead.utmSource || lead.utmCampaign) && (
            <p className="admin-muted">
              Source: {[lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(" / ")}
            </p>
          )}
        </div>

        <div>
          <h4>Reach out</h4>
          <div className="admin-row-actions">
            {lead.phone && (
              <>
                <a className="admin-btn" href={telHref(lead.phone)}>
                  Call
                </a>
                <a className="admin-btn" href={`sms:+1${digits}`}>
                  Text
                </a>
              </>
            )}
            {lead.email && (
              <a className="admin-btn" href={emailHref(lead)}>
                Email
              </a>
            )}
          </div>
          {!lead.booked && (
            <div className="admin-leads__code">
              <select value={code.kind} onChange={(e) => setCode((c) => ({ ...c, kind: e.target.value }))}>
                <option value="PERCENT">% off</option>
                <option value="FIXED">$ off</option>
              </select>
              <input
                type="number"
                min={code.kind === "PERCENT" ? 1 : 0.01}
                max={code.kind === "PERCENT" ? 100 : undefined}
                step={code.kind === "PERCENT" ? 1 : 0.01}
                value={code.value}
                onChange={(e) => setCode((c) => ({ ...c, value: e.target.value }))}
                aria-label="Discount amount"
              />
              <button type="button" className="admin-btn" disabled={busy || !code.value} onClick={createCode}>
                Create discount code
              </button>
            </div>
          )}
          {lastCode && (
            <p className="admin-muted">
              Latest code: <code>{lastCode}</code>
            </p>
          )}
        </div>
      </div>

      <div className="admin-booking__note">
        <h4>Notes</h4>
        <form className="admin-leads__note-form" onSubmit={addNote}>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Called, left voicemail"
            maxLength={2000}
          />
          <button type="submit" className="admin-btn" disabled={busy || !note.trim()}>
            Add note
          </button>
        </form>
        {lead.notes.length > 0 && (
          <ul className="admin-leads__notes">
            {lead.notes.map((n) => (
              <li key={n.id}>
                <span className="admin-muted">{fmtWhen(n.createdAt)}</span> {n.body}
              </li>
            ))}
          </ul>
        )}
      </div>

      {err && <p className="admin-error">{err}</p>}

      {converting ? (
        <ManualBookingForm
          lead={lead}
          onCancel={() => setConverting(false)}
          onCreated={() => {
            setConverting(false);
            onBooked();
          }}
        />
      ) : (
        <div className="admin-booking__actions">
          {!lead.booked && (
            <button type="button" className="admin-btn admin-btn--primary" onClick={() => setConverting(true)}>
              Convert to booking
            </button>
          )}
          <button type="button" className="admin-btn admin-btn--danger" onClick={remove}>
            Delete
          </button>
        </div>
      )}
    </article>
  );
}

// ─── Customers ──────────────────────────────────────────────────────────────

function CustomersList() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    listCustomers().then(setRows).catch((e) => setError(e.message));
  }, []);

  const needle = q.trim().toLowerCase();
  const visible = (rows ?? []).filter(
    (c) => !needle || [c.name, c.email, c.phone].some((v) => (v || "").toLowerCase().includes(needle))
  );

  return (
    <>
      <p className="admin-muted">
        Everyone from bookings (online and manual) and leads, matched by phone (or by email when it belongs to just
        one phone). Spend is before tax, on upcoming and completed bookings. Click a customer to see their orders.
      </p>
      <div className="admin-panel__controls admin-leads__filters">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone" />
        <span className="admin-panel__count">{rows ? `${visible.length} customers` : ""}</span>
      </div>
      {error && <p className="admin-error">{error}</p>}
      {rows === null && !error && <p className="admin-muted">Loading…</p>}
      {rows && (
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th className="admin-num">Bookings</th>
                <th className="admin-num">Spent</th>
                <th>Last event</th>
                <th>Open leads</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <Fragment key={c.id}>
                <tr
                  className="admin-leads__customer"
                  onClick={() => setOpenId((id) => (id === c.id ? null : c.id))}
                  aria-expanded={openId === c.id}
                >
                  <td>
                    <span className="admin-leads__caret">{openId === c.id ? "▾" : "▸"}</span>
                    {c.name || "—"}
                    {c.bookings > 1 && <span className="admin-chip admin-leads__repeat">repeat</span>}
                  </td>
                  <td className="admin-muted">{[c.email, c.phone].filter(Boolean).join(" · ")}</td>
                  <td className="admin-num">{c.bookings}</td>
                  <td className="admin-num">{formatCents(c.spentCents)}</td>
                  <td>{c.lastEventDate ? formatDateLong(c.lastEventDate) : "—"}</td>
                  <td>{c.openLeads > 0 ? <span className="admin-chip admin-chip--warn">{c.openLeads}</span> : "—"}</td>
                </tr>
                {openId === c.id && (
                  <tr className="admin-leads__orders">
                    <td colSpan={6}>
                      {c.orders.length === 0 ? (
                        <p className="admin-muted">No bookings yet, only checkout leads.</p>
                      ) : (
                        <ul>
                          {c.orders.map((o) => (
                            <li key={o.id}>
                              <strong>{formatDateLong(o.eventDate)}</strong> · {formatCents(o.totalCents)} ·{" "}
                              <span className={`admin-status admin-status--${o.status.toLowerCase()}`}>{o.status}</span>
                              {o.source === "MANUAL" && <span className="admin-chip admin-chip--manual">Manual</span>}
                              <span className="admin-muted"> · ref {o.id.slice(-6)}</span>
                              <div className="admin-muted">{o.items.join(", ") || "—"}</div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ─── Google Ads offline conversions ─────────────────────────────────────────

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

function ConversionsList() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(CONVERSION_NAME_KEY) || "";
    } catch {
      return "";
    }
  });
  useEffect(() => {
    listAdsConversions().then(setRows).catch((e) => setError(e.message));
  }, []);

  const uploadable = (rows ?? []).filter((r) => r.clickIdType === "gclid");

  const download = () => {
    try {
      localStorage.setItem(CONVERSION_NAME_KEY, name.trim());
    } catch {
      /* ignore */
    }
    const lines = [
      ["Google Click ID", "Conversion Name", "Conversion Time", "Conversion Value", "Conversion Currency"],
      ...uploadable.map((r) => [r.clickId, name.trim(), r.conversionTime, (r.valueCents / 100).toFixed(2), "USD"]),
    ];
    const blob = new Blob([lines.map((l) => l.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ads-offline-conversions-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <p className="admin-muted">
        Manual bookings that came from a Google Ads click (converted leads). Online bookings are already counted by
        the site's tag, so they aren't listed. Upload the CSV in Google Ads under Goals → Conversions → Uploads, using
        the name of an offline "Import from clicks" conversion action. Google only accepts clicks from the last 90
        days, and re-uploading the same row is ignored, so it's safe to upload the whole file each time.
      </p>
      {error && <p className="admin-error">{error}</p>}
      {rows === null && !error && <p className="admin-muted">Loading…</p>}
      {rows && (
        <>
          <div className="admin-panel__controls admin-leads__filters">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Conversion action name in Google Ads"
            />
            <button
              type="button"
              className="admin-btn admin-btn--primary"
              disabled={!name.trim() || uploadable.length === 0}
              onClick={download}
            >
              Download CSV ({uploadable.length})
            </button>
          </div>
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Event</th>
                  <th>Converted</th>
                  <th className="admin-num">Value</th>
                  <th>Click</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="admin-muted">
                      None yet. Converting a lead that came from an ad adds it here.
                    </td>
                  </tr>
                )}
                {rows.map((r) => (
                  <tr key={r.bookingId}>
                    <td>{r.customerName}</td>
                    <td>{formatDateLong(r.eventDate)}</td>
                    <td className="admin-muted">{r.conversionTime}</td>
                    <td className="admin-num">{formatCents(r.valueCents)}</td>
                    <td className="admin-muted">
                      {r.clickIdType === "gclid" ? "gclid" : `${r.clickIdType} (iOS app click, can't be uploaded this way)`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
