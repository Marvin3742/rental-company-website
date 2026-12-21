// Admin auth: signed httpOnly JWT cookie per admin user. Roles (MASTER / VIEWER)
// and the active flag are read from the DB on every request (requireUser), so a
// role change or a disabled account takes effect at once, not when the cookie expires.
import jwt from "jsonwebtoken";
import { HttpError } from "./http.js";
import { prisma } from "./prisma.js";

const COOKIE_NAME = "solimar_admin";
const MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

function getSecret() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("JWT_SECRET is not set");
  return s;
}

export function signAdminToken(payload) {
  return jwt.sign(payload, getSecret(), { algorithm: "HS256", expiresIn: MAX_AGE_SECONDS });
}

function parseCookies(req) {
  const header = req.headers?.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k) out[k] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function setAuthCookie(res, token) {
  const attrs = [
    `${COOKIE_NAME}=${token}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${MAX_AGE_SECONDS}`,
  ];
  if (process.env.NODE_ENV === "production") attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

export function clearAuthCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

/** Throws HttpError(401) if the request has no valid admin session. Returns the token payload. */
export function requireAdmin(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token) throw new HttpError(401, "Not authenticated");
  try {
    // Pin the algorithm so a token can't downgrade verification to a weaker
    // or mismatched scheme than the one we sign with.
    return jwt.verify(token, getSecret(), { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, "Session expired");
  }
}

/** Read-only accounts may only GET these admin routes (the tabs they can see). */
export const VIEWER_ROUTES = ["me", "bookings", "products", "availability", "finances", "leads"];

/**
 * The signed-in admin user, freshly loaded: throws 401 when signed out, expired,
 * deleted or deactivated. Returns { id, email, name, role, locale }.
 */
export async function requireUser(req) {
  const payload = requireAdmin(req);
  const user = payload.sub
    ? await prisma.adminUser.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, name: true, role: true, locale: true, active: true },
      })
    : null;
  if (!user || !user.active) throw new HttpError(401, "Not authenticated");
  return user;
}

/** requireUser + MASTER role, else 403. */
export async function requireMaster(req) {
  const user = await requireUser(req);
  if (user.role !== "MASTER") throw new HttpError(403, "Read-only account");
  return user;
}
