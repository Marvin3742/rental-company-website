import { useEffect, useMemo, useState } from "react";
import { getFinances } from "../../lib/admin";
import { formatCents } from "../../lib/format";

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Ranges are by EVENT date, so "this year" includes events booked for later this year.
function rangeFor(period) {
  const now = new Date();
  const y = now.getFullYear();
  switch (period) {
    case "thisYear":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case "lastYear":
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
    case "last12":
      return { from: iso(new Date(y, now.getMonth() - 11, 1)), to: iso(new Date(y, now.getMonth() + 1, 0)) };
    case "nextYear":
      return { from: `${y + 1}-01-01`, to: `${y + 1}-12-31` };
    default:
      return {};
  }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (key, withYear) => {
  const [y, m] = key.split("-").map(Number);
  return withYear ? `${MONTHS[m - 1]} ${String(y).slice(2)}` : MONTHS[m - 1];
};
const money = (c) => formatCents(c).replace(/\.00$/, "");

export default function FinancesPanel() {
  const [period, setPeriod] = useState("thisYear");
  const [scope, setScope] = useState("all");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getFinances({ ...rangeFor(period), scope })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError(null);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [period, scope]);

  const s = data?.summary;

  return (
    <section className="admin-panel">
      <div className="admin-panel__bar">
        <h2 className="admin-panel__title">Finances</h2>
        <div className="admin-panel__controls">
          <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period">
            <option value="thisYear">This year</option>
            <option value="last12">Last 12 months</option>
            <option value="lastYear">Last year</option>
            <option value="nextYear">Next year</option>
            <option value="all">All time</option>
          </select>
          <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Which bookings">
            <option value="all">Upcoming + completed</option>
            <option value="completed">Completed only</option>
          </select>
        </div>
      </div>
      <p className="admin-muted">
        By event date. Revenue is before sales tax. Cancelled, expired and unpaid holds don't count.
      </p>
      {error && <p className="admin-error">{error}</p>}
      {!data && !error && <p className="admin-muted">Loading…</p>}

      {s && (
        <>
          <div className="admin-fin__tiles">
            <Tile label="Revenue" value={money(s.revenueCents)} sub={`Online ${money(s.online.revenueCents)} · Manual ${money(s.manual.revenueCents)}`} />
            <Tile label="Bookings" value={s.bookings} sub={`${s.online.bookings} online · ${s.manual.bookings} manual`} />
            <Tile label="Average order" value={money(s.avgOrderCents)} />
            <Tile label="Collected" value={money(s.collectedCents)} sub="incl. tax, as recorded" />
            <Tile
              label="To collect"
              value={money(s.outstandingCents)}
              sub={`${s.outstandingBookings} upcoming event${s.outstandingBookings === 1 ? "" : "s"}, any date`}
            />
            <Tile label="Sales tax" value={money(s.taxCents)} sub="collected for the state" />
          </div>
          {s.unrecordedBookings > 0 && (
            <p className="admin-note">
              {s.unrecordedBookings} past booking{s.unrecordedBookings === 1 ? " has" : "s have"} a balance of{" "}
              {money(s.unrecordedCents)} that was never marked collected. If it was paid on delivery, use “Record
              balance” on the booking in Bookings so Collected is right.
            </p>
          )}
          <p className="admin-muted admin-fin__breakdown">
            Rentals {money(s.rentalsCents)} · Delivery {money(s.deliveryCents)} · Small-order fees{" "}
            {money(s.smallOrderFeeCents)} · Discounts −{money(s.discountCents)}
          </p>

          <MonthlyChart months={data.monthly} />

          <ItemTable
            title="Products"
            rows={data.products}
            note="Times rented and units include products rented inside packages; revenue counts only products rented on their own (package revenue is below). List prices, before order discounts."
          />
          <ItemTable title="Packages" rows={data.packages} note="Package prices as booked, before order discounts." />
        </>
      )}
    </section>
  );
}

function Tile({ label, value, sub }) {
  return (
    <div className="admin-fin__tile">
      <div className="admin-fin__tile-label">{label}</div>
      <div className="admin-fin__tile-value">{value}</div>
      {sub && <div className="admin-fin__tile-sub">{sub}</div>}
    </div>
  );
}

function MonthlyChart({ months }) {
  const [hover, setHover] = useState(null);
  const [asTable, setAsTable] = useState(false);
  const max = useMemo(() => Math.max(1, ...months.map((m) => m.revenueCents)), [months]);
  const multiYear = new Set(months.map((m) => m.month.slice(0, 4))).size > 1;
  // A recessive gridline at a round value near the top.
  const step = 10 ** Math.floor(Math.log10(max / 100)) * 100;
  const gridCents = Math.floor(max / step) * step;

  if (months.length === 0) return <p className="admin-muted">No bookings in this period.</p>;

  return (
    <div className="admin-fin__card">
      <div className="admin-fin__card-head">
        <h3 className="admin-additem__title">Revenue by month</h3>
        <button type="button" className="admin-btn admin-btn--ghost" onClick={() => setAsTable((t) => !t)}>
          {asTable ? "Show chart" : "Show table"}
        </button>
      </div>
      {asTable ? (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Month</th>
              <th className="admin-num">Bookings</th>
              <th className="admin-num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <td>{monthLabel(m.month, true)}</td>
                <td className="admin-num">{m.bookings}</td>
                <td className="admin-num">{money(m.revenueCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="admin-fin__chart" onMouseLeave={() => setHover(null)}>
          {gridCents > 0 && (
            <div className="admin-fin__gridlayer" aria-hidden="true">
              <div className="admin-fin__grid" style={{ bottom: `${(gridCents / max) * 100}%` }}>
                <span>{money(gridCents)}</span>
              </div>
            </div>
          )}
          {months.map((m, i) => (
            <div
              key={m.month}
              className={`admin-fin__col ${hover === i ? "is-hover" : ""}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              tabIndex={0}
              aria-label={`${monthLabel(m.month, true)}: ${money(m.revenueCents)}, ${m.bookings} bookings`}
            >
              <div className="admin-fin__bar-area">
                <div className="admin-fin__bar" style={{ height: `${(m.revenueCents / max) * 100}%` }} />
              </div>
              <div className="admin-fin__xlabel">{monthLabel(m.month, multiYear && (i === 0 || m.month.endsWith("-01")))}</div>
              {hover === i && (
                <div className={`admin-fin__tip ${i > months.length / 2 ? "admin-fin__tip--left" : ""}`}>
                  <strong>{monthLabel(m.month, true)}</strong>
                  <div>{money(m.revenueCents)}</div>
                  <div className="admin-muted">
                    {m.bookings} booking{m.bookings === 1 ? "" : "s"}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ItemTable({ title, rows, note }) {
  const [sort, setSort] = useState("revenueCents");
  const sorted = useMemo(() => [...rows].sort((a, b) => b[sort] - a[sort] || b.revenueCents - a.revenueCents), [rows, sort]);
  const maxRev = Math.max(1, ...rows.map((r) => r.revenueCents));
  const th = (key, label) => (
    <th className="admin-num">
      <button type="button" className={`admin-fin__sort ${sort === key ? "is-active" : ""}`} onClick={() => setSort(key)}>
        {label}
        {sort === key ? " ↓" : ""}
      </button>
    </th>
  );

  return (
    <div className="admin-fin__card">
      <h3 className="admin-additem__title">{title}</h3>
      <p className="admin-muted">{note}</p>
      {rows.length === 0 ? (
        <p className="admin-muted">None in this period.</p>
      ) : (
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Item</th>
                {th("bookings", "Times rented")}
                {th("units", "Units")}
                {th("revenueCents", "Revenue")}
                <th className="admin-fin__share-col" aria-hidden="true"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td className="admin-num">{r.bookings}</td>
                  <td className="admin-num">{r.units}</td>
                  <td className="admin-num">{money(r.revenueCents)}</td>
                  <td className="admin-fin__share-col" aria-hidden="true">
                    <div className="admin-fin__share" style={{ width: `${(r.revenueCents / maxRev) * 100}%` }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
