// Single entry point for most /api/admin/* routes, consolidated into one
// serverless function to stay under Vercel Hobby's 12-function limit.
// api/admin/upload.js stays separate — it needs the raw request body
// (bodyParser disabled), which can't be mixed with the JSON-parsed routes here.
import availability from "../../lib/server/admin/availability.js";
import blackouts from "../../lib/server/admin/blackouts.js";
import bookings from "../../lib/server/admin/bookings.js";
import discounts from "../../lib/server/admin/discounts.js";
import finances from "../../lib/server/admin/finances.js";
import leads from "../../lib/server/admin/leads.js";
import login from "../../lib/server/admin/login.js";
import logout from "../../lib/server/admin/logout.js";
import me from "../../lib/server/admin/me.js";
import packages from "../../lib/server/admin/packages.js";
import products from "../../lib/server/admin/products.js";
import settings from "../../lib/server/admin/settings.js";
import users from "../../lib/server/admin/users.js";
import { requireUser, VIEWER_ROUTES } from "../../lib/server/auth.js";
import { HttpError } from "../../lib/server/http.js";

const routes = { availability, blackouts, bookings, discounts, finances, leads, login, logout, me, packages, products, settings, users };
const PUBLIC = ["login", "logout"];

export default async function handler(req, res) {
  const fn = routes[req.query.route];
  if (!fn) return res.status(404).json({ error: "Not found" });
  // Role check for every admin route, in one place: read-only (VIEWER) accounts
  // may only read their own tabs; anything that changes data needs MASTER.
  if (!PUBLIC.includes(req.query.route)) {
    try {
      const user = await requireUser(req);
      const readOnlyOk = req.method === "GET" && VIEWER_ROUTES.includes(req.query.route);
      if (user.role !== "MASTER" && !readOnlyOk) throw new HttpError(403, "Read-only account");
      req.adminUser = user;
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status >= 500) console.error(err);
      return res.status(status).json({ error: status >= 500 ? "Server error" : err.message });
    }
  }
  return fn(req, res);
}
