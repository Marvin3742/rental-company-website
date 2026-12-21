// GET /api/admin/finances?from=YYYY-MM-DD&to=YYYY-MM-DD&scope=all|completed
// Revenue dashboard over bookings whose EVENT DATE falls in the range.
// scope=all (default) counts UPCOMING + COMPLETED (booked revenue); scope=completed
// counts only events that already happened. Cancelled/expired/pending never count.
//
// Revenue is pre-tax: WEB bookings keep tax beside totalCents, MANUAL bookings
// fold it in, so MANUAL revenue = totalCents - taxCents.
// Per-item revenue is list price × quantity from the booking lines, before
// order-level discounts; packages earn their own revenue, and their products
// count toward units/bookings but not revenue.
import { withApi, HttpError } from "../http.js";
import { prisma } from "../prisma.js";
import { requireAdmin } from "../auth.js";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const revenueCents = (b) => (b.source === "MANUAL" ? b.totalCents - b.taxCents : b.totalCents);
const grandTotalCents = (b) => (b.source === "MANUAL" ? b.totalCents : b.totalCents + b.taxCents);

function addTo(map, key, name, { bookingId, units = 0, revenue = 0 }) {
  let row = map.get(key);
  if (!row) {
    row = { id: key, name, bookingIds: new Set(), units: 0, revenueCents: 0 };
    map.set(key, row);
  }
  row.bookingIds.add(bookingId);
  row.units += units;
  row.revenueCents += revenue;
}

const finish = (map) =>
  [...map.values()]
    .map(({ bookingIds, ...r }) => ({ ...r, bookings: bookingIds.size }))
    .sort((a, b) => b.revenueCents - a.revenueCents || b.units - a.units);

export default withApi({
  async GET(req) {
    requireAdmin(req);
    const { from, to, scope = "all" } = req.query ?? {};
    if ((from && !ISO.test(from)) || (to && !ISO.test(to))) throw new HttpError(400, "from/to must be YYYY-MM-DD");
    if (!["all", "completed"].includes(scope)) throw new HttpError(400, "scope must be all or completed");

    const where = { status: { in: scope === "completed" ? ["COMPLETED"] : ["UPCOMING", "COMPLETED"] } };
    if (from || to) {
      where.eventDate = {};
      if (from) where.eventDate.gte = new Date(`${from}T00:00:00.000Z`);
      if (to) where.eventDate.lte = new Date(`${to}T00:00:00.000Z`);
    }

    const bookings = await prisma.booking.findMany({
      where,
      orderBy: { eventDate: "asc" },
      select: {
        id: true, source: true, status: true, eventDate: true, totalCents: true, taxCents: true, subtotalCents: true,
        deliveryFeeCents: true, smallOrderFeeCents: true, discountCents: true, balanceDueCents: true,
        lines: {
          select: {
            lineType: true, quantity: true, unitPriceCents: true,
            product: { select: { id: true, name: true } },
            package: { select: { id: true, name: true } },
          },
        },
      },
    });

    const summary = {
      revenueCents: 0, bookings: 0, avgOrderCents: 0, rentalsCents: 0, deliveryCents: 0, smallOrderFeeCents: 0,
      discountCents: 0, taxCents: 0, collectedCents: 0, outstandingCents: 0, unrecordedCents: 0, unrecordedBookings: 0,
      online: { bookings: 0, revenueCents: 0 }, manual: { bookings: 0, revenueCents: 0 },
    };
    const monthly = new Map(); // "YYYY-MM" → { month, revenueCents, bookings }
    const products = new Map();
    const packages = new Map();

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    for (const b of bookings) {
      const rev = revenueCents(b);
      summary.revenueCents += rev;
      summary.bookings += 1;
      summary.rentalsCents += b.subtotalCents;
      summary.deliveryCents += b.deliveryFeeCents;
      summary.smallOrderFeeCents += b.smallOrderFeeCents;
      summary.discountCents += b.discountCents;
      summary.taxCents += b.taxCents;
      // A balance left on an event that already happened was almost always paid
      // on delivery but never marked collected in Bookings, so it's kept apart
      // from what's still to collect on upcoming events.
      if (b.status === "COMPLETED" || b.eventDate < today) {
        summary.unrecordedCents += b.balanceDueCents;
        if (b.balanceDueCents > 0) summary.unrecordedBookings += 1;
      }
      summary.collectedCents += grandTotalCents(b) - b.balanceDueCents;
      const side = b.source === "MANUAL" ? summary.manual : summary.online;
      side.bookings += 1;
      side.revenueCents += rev;

      const month = b.eventDate.toISOString().slice(0, 7);
      const m = monthly.get(month) ?? { month, revenueCents: 0, bookings: 0 };
      m.revenueCents += rev;
      m.bookings += 1;
      monthly.set(month, m);

      for (const l of b.lines) {
        if (l.lineType === "ITEM" && l.product) {
          addTo(products, l.product.id, l.product.name, { bookingId: b.id, units: l.quantity, revenue: l.unitPriceCents * l.quantity });
        } else if (l.lineType === "PACKAGE_COMPONENT" && l.product) {
          addTo(products, l.product.id, l.product.name, { bookingId: b.id, units: l.quantity });
        } else if (l.lineType === "PACKAGE_DISPLAY" && l.package) {
          addTo(packages, l.package.id, l.package.name, { bookingId: b.id, units: l.quantity, revenue: l.unitPriceCents * l.quantity });
        }
      }
    }
    // "To collect" ignores the period: every balance still due on an upcoming
    // event is money to collect, whichever month or year the event falls in.
    const due = await prisma.booking.aggregate({
      where: { status: "UPCOMING", eventDate: { gte: today }, balanceDueCents: { gt: 0 } },
      _sum: { balanceDueCents: true },
      _count: true,
    });
    summary.outstandingCents = due._sum.balanceDueCents ?? 0;
    summary.outstandingBookings = due._count;

    summary.avgOrderCents = summary.bookings ? Math.round(summary.revenueCents / summary.bookings) : 0;

    // Fill empty months so the chart shows gaps as zero, not as missing bars.
    const months = [...monthly.keys()].sort();
    const series = [];
    if (months.length) {
      const start = (from ?? months[0]).slice(0, 7);
      const end = (to ?? months[months.length - 1]).slice(0, 7);
      let [y, mo] = start.split("-").map(Number);
      for (let guard = 0; guard < 240; guard++) {
        const key = `${y}-${String(mo).padStart(2, "0")}`;
        if (key > end) break;
        series.push(monthly.get(key) ?? { month: key, revenueCents: 0, bookings: 0 });
        mo += 1;
        if (mo > 12) {
          mo = 1;
          y += 1;
        }
      }
    }

    return { summary, monthly: series, products: finish(products), packages: finish(packages) };
  },
});
