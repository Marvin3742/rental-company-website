// GET    /api/admin/packages                → list packages (with bill-of-materials)
// POST   /api/admin/packages { ...fields }   → create a package
// PATCH  /api/admin/packages { id, ...fields }→ update fields and/or the BOM
// DELETE /api/admin/packages { id }           → delete (blocked if it has booking history)
import { withApi, HttpError } from "../http.js";
import { prisma } from "../prisma.js";
import { requireAdmin } from "../auth.js";
import {
  PACKAGE_DISCOUNT_OPTIONS,
  DEFAULT_PACKAGE_DISCOUNT,
  packagePriceCents,
  packageRegularCents,
  packageIncludes,
} from "../../../src/lib/packagePricing.js";

/** null = custom price; otherwise one of PACKAGE_DISCOUNT_OPTIONS. */
function parseDiscountPct(v) {
  if (v === null) return null;
  const n = Number(v);
  if (!PACKAGE_DISCOUNT_OPTIONS.includes(n)) {
    throw new HttpError(400, `discountPct must be one of ${PACKAGE_DISCOUNT_OPTIONS.join(", ")} or null`);
  }
  return n;
}

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "package";

async function uniqueSlug(name) {
  const base = slugify(name);
  let slug = base;
  let n = 1;
  while (await prisma.package.findUnique({ where: { slug } })) slug = `${base}-${++n}`;
  return slug;
}

const nonNegInt = (v, label) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new HttpError(400, `${label} must be a non-negative integer`);
  return n;
};

/** Validate + merge a bill-of-materials array. Returns undefined if `items` wasn't provided. */
async function normalizeItems(items) {
  if (items === undefined) return undefined;
  if (!Array.isArray(items)) throw new HttpError(400, "items must be an array");

  const merged = new Map(); // productId -> quantity
  for (const it of items) {
    if (!it?.productId) continue;
    const qty = nonNegInt(it.quantity, "item quantity");
    if (qty <= 0) continue;
    merged.set(String(it.productId), (merged.get(String(it.productId)) ?? 0) + qty);
  }
  const result = [...merged.entries()].map(([productId, quantity]) => ({ productId, quantity }));

  if (result.length > 0) {
    const found = await prisma.product.findMany({
      where: { id: { in: result.map((r) => r.productId) } },
      select: { id: true },
    });
    const ok = new Set(found.map((f) => f.id));
    for (const r of result) {
      if (!ok.has(r.productId)) throw new HttpError(400, "A selected item no longer exists");
    }
  }
  return result;
}

const withItems = {
  include: {
    items: {
      include: {
        product: { select: { name: true, slug: true, priceCents: true, category: true, sortOrder: true } },
      },
    },
  },
};

/** Keep the stored price in step with the items when a discount is set (the
 * live price is always recomputed; this just keeps the column truthful). */
async function syncStoredPrice(pkg, client) {
  if (pkg.discountPct == null) return pkg;
  const priceCents = packagePriceCents(pkg);
  if (priceCents === pkg.priceCents) return pkg;
  return client.package.update({ where: { id: pkg.id }, data: { priceCents }, ...withItems });
}

/** After an item's price changes: refresh the stored price of every package
 * with a discount that contains it. */
export async function syncPackagesWithProduct(productId, client = prisma) {
  const pkgs = await client.package.findMany({
    where: { discountPct: { not: null }, items: { some: { productId } } },
    ...withItems,
  });
  for (const p of pkgs) await syncStoredPrice(p, client);
}

function serialize(p) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    priceCents: packagePriceCents(p), // what it sells for now
    customPriceCents: p.priceCents, // used when discountPct is null
    discountPct: p.discountPct,
    regularCents: packageRegularCents(p.items),
    includes: packageIncludes(p),
    image: p.image,
    includesDisplay: Array.isArray(p.includesDisplay) ? p.includesDisplay : [],
    badge: p.badge,
    tagline: p.tagline,
    sortOrder: p.sortOrder,
    active: p.active,
    items: (p.items ?? []).map((it) => ({
      productId: it.productId,
      quantity: it.quantity,
      name: it.product?.name ?? null,
      slug: it.product?.slug ?? null,
    })),
  };
}

export default withApi({
  async GET(req) {
    requireAdmin(req);
    const packages = await prisma.package.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      ...withItems,
    });
    return packages.map(serialize);
  },

  async POST(req) {
    requireAdmin(req);
    const { name, priceCents, discountPct, image, includesDisplay, badge, tagline, items, sortOrder } = req.body ?? {};
    if (!name || !String(name).trim()) throw new HttpError(400, "Name is required");
    const discount = discountPct === undefined ? DEFAULT_PACKAGE_DISCOUNT : parseDiscountPct(discountPct);
    const bom = (await normalizeItems(items)) ?? [];
    let sortOrderValue = 0;
    if (sortOrder !== undefined) {
      const n = Number(sortOrder);
      if (!Number.isInteger(n)) throw new HttpError(400, "sortOrder must be an integer");
      sortOrderValue = n;
    }

    const pkg = await prisma.package.create({
      data: {
        slug: await uniqueSlug(name),
        name: String(name).trim(),
        // A custom price is required; with a discount it's filled in from the items below.
        priceCents: discount == null ? nonNegInt(priceCents, "priceCents") : 0,
        discountPct: discount,
        image: image ? String(image) : null,
        includesDisplay: Array.isArray(includesDisplay) ? includesDisplay.filter(Boolean) : [],
        badge: badge ? String(badge).trim() : null,
        tagline: tagline ? String(tagline).trim() : null,
        sortOrder: sortOrderValue,
        active: true,
        items: { create: bom },
      },
      ...withItems,
    });
    return serialize(await syncStoredPrice(pkg, prisma));
  },

  async PATCH(req) {
    requireAdmin(req);
    const { id, name, priceCents, discountPct, image, includesDisplay, badge, tagline, active, items, sortOrder } =
      req.body ?? {};
    if (!id) throw new HttpError(400, "id is required");
    const existing = await prisma.package.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Package not found");

    const data = {};
    if (name !== undefined) {
      if (!String(name).trim()) throw new HttpError(400, "Name can't be empty");
      data.name = String(name).trim();
    }
    if (discountPct !== undefined) data.discountPct = parseDiscountPct(discountPct);
    // The typed price only counts as a custom price (no discount set).
    const custom = (data.discountPct !== undefined ? data.discountPct : existing.discountPct) == null;
    if (custom && priceCents !== undefined) data.priceCents = nonNegInt(priceCents, "priceCents");
    if (image !== undefined) data.image = image ? String(image) : null;
    if (includesDisplay !== undefined) {
      if (!Array.isArray(includesDisplay)) throw new HttpError(400, "includesDisplay must be an array");
      data.includesDisplay = includesDisplay.filter(Boolean);
    }
    if (badge !== undefined) data.badge = badge ? String(badge).trim() : null;
    if (tagline !== undefined) data.tagline = tagline ? String(tagline).trim() : null;
    if (active !== undefined) data.active = Boolean(active);
    if (sortOrder !== undefined) {
      const n = Number(sortOrder);
      if (!Number.isInteger(n)) throw new HttpError(400, "sortOrder must be an integer");
      data.sortOrder = n;
    }

    const bom = await normalizeItems(items); // undefined = leave BOM untouched

    const pkg = await prisma.$transaction(async (tx) => {
      if (bom !== undefined) {
        await tx.packageItem.deleteMany({ where: { packageId: id } });
        if (bom.length > 0) {
          await tx.packageItem.createMany({ data: bom.map((b) => ({ packageId: id, ...b })) });
        }
      }
      const updated = await tx.package.update({ where: { id }, data, ...withItems });
      return syncStoredPrice(updated, tx);
    });
    return serialize(pkg);
  },

  async DELETE(req) {
    requireAdmin(req);
    const { id } = req.body ?? {};
    if (!id) throw new HttpError(400, "id is required");
    const existing = await prisma.package.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Package not found");

    const bookingLines = await prisma.bookingLine.count({ where: { sourcePackageId: id } });
    if (bookingLines > 0) {
      throw new HttpError(409, "This package has booking history and can't be deleted. Turn off Active to hide it instead.");
    }

    // PackageItem rows cascade-delete with the package.
    await prisma.package.delete({ where: { id } });
    return { id, deleted: true };
  },
});
