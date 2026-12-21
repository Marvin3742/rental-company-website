// MASTER only (enforced in api/admin/[route].js; VIEWERs never reach this).
// GET    /api/admin/users                                         → all admin accounts
// POST   /api/admin/users { name, email, role, locale, password } → add an account
// PATCH  /api/admin/users { id, name?, role?, locale?, active?, password? }
// DELETE /api/admin/users { id }
// Guards: you can't demote, deactivate or delete yourself, and there is always
// at least one active MASTER, so nobody can lock the business out of the admin.
import bcrypt from "bcryptjs";
import { withApi, HttpError } from "../http.js";
import { prisma } from "../prisma.js";

const ROLES = ["MASTER", "VIEWER"];
const LOCALES = ["en", "es"];
const MIN_PASSWORD = 10;
const select = { id: true, email: true, name: true, role: true, locale: true, active: true, createdAt: true };

const serialize = (u) => ({ ...u, createdAt: u.createdAt.toISOString() });

function checkPassword(pw) {
  if (typeof pw !== "string" || pw.length < MIN_PASSWORD) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD} characters`);
  }
}

async function otherActiveMasters(id) {
  return prisma.adminUser.count({ where: { role: "MASTER", active: true, id: { not: id } } });
}

export default withApi({
  async GET() {
    const rows = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select });
    return rows.map(serialize);
  },

  async POST(req) {
    const { name, email, role, locale, password } = req.body ?? {};
    const cleanEmail = String(email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) throw new HttpError(400, "Enter a valid email");
    if (!String(name ?? "").trim()) throw new HttpError(400, "Name is required");
    if (!ROLES.includes(role)) throw new HttpError(400, "Choose a role");
    checkPassword(password);
    if (await prisma.adminUser.findUnique({ where: { email: cleanEmail } })) {
      throw new HttpError(409, "An account with that email already exists");
    }
    const user = await prisma.adminUser.create({
      data: {
        email: cleanEmail,
        name: String(name).trim().slice(0, 80),
        role,
        // Read-only accounts default to Spanish unless a language is picked.
        locale: LOCALES.includes(locale) ? locale : role === "VIEWER" ? "es" : "en",
        passwordHash: await bcrypt.hash(password, 10),
      },
      select,
    });
    return serialize(user);
  },

  async PATCH(req) {
    const me = req.adminUser;
    const { id, name, role, locale, active, password } = req.body ?? {};
    const user = id ? await prisma.adminUser.findUnique({ where: { id } }) : null;
    if (!user) throw new HttpError(404, "Account not found");

    const data = {};
    if (name !== undefined) {
      if (!String(name).trim()) throw new HttpError(400, "Name is required");
      data.name = String(name).trim().slice(0, 80);
    }
    if (locale !== undefined) {
      if (!LOCALES.includes(locale)) throw new HttpError(400, "Invalid language");
      data.locale = locale;
    }
    if (role !== undefined) {
      if (!ROLES.includes(role)) throw new HttpError(400, "Invalid role");
      data.role = role;
    }
    if (active !== undefined) data.active = Boolean(active);
    if (password !== undefined) {
      checkPassword(password);
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    const losesMaster = user.role === "MASTER" && user.active && (data.role === "VIEWER" || data.active === false);
    if (losesMaster && id === me.id) throw new HttpError(400, "You can't remove your own master access");
    if (losesMaster && (await otherActiveMasters(id)) === 0) {
      throw new HttpError(400, "There must always be at least one active master account");
    }

    const updated = await prisma.adminUser.update({ where: { id }, data, select });
    return serialize(updated);
  },

  async DELETE(req) {
    const me = req.adminUser;
    const { id } = req.body ?? {};
    const user = id ? await prisma.adminUser.findUnique({ where: { id } }) : null;
    if (!user) throw new HttpError(404, "Account not found");
    if (id === me.id) throw new HttpError(400, "You can't delete the account you're signed in with");
    if (user.role === "MASTER" && user.active && (await otherActiveMasters(id)) === 0) {
      throw new HttpError(400, "There must always be at least one active master account");
    }
    await prisma.adminUser.delete({ where: { id } });
    return { id, deleted: true };
  },
});
