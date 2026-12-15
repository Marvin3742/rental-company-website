// A package's price and its "what's included" list are both worked out from its
// items, so they follow any change to an item's price or name, or to what's in
// the package. Shared by the server (what's charged) and the admin (live
// preview), so the two can't disagree.
//
// Price = the items at their regular prices, less the package's discount %,
// rounded to the nearest $5. A package with no discount set (discountPct null)
// keeps the custom price typed into the admin (priceCents).

export const PACKAGE_DISCOUNT_OPTIONS = [0, 5, 10, 15, 20, 25, 30];
export const DEFAULT_PACKAGE_DISCOUNT = 10;

// Same order as the rentals page: tents, tables & chairs first, then inflatables.
const CATEGORY_ORDER = { TENTS_TABLES_CHAIRS: 0, INFLATABLES: 1 };

/** items: [{ quantity, product: { name, priceCents, category, sortOrder } }] → sorted copy */
export function sortPackageItems(items) {
  return [...(items ?? [])]
    .filter((it) => it?.product)
    .sort(
      (a, b) =>
        (CATEGORY_ORDER[a.product.category] ?? 9) - (CATEGORY_ORDER[b.product.category] ?? 9) ||
        (a.product.sortOrder ?? 0) - (b.product.sortOrder ?? 0) ||
        String(a.product.name).localeCompare(String(b.product.name))
    );
}

/** What the items cost on their own (regular prices). */
export function packageRegularCents(items) {
  return (items ?? []).reduce((sum, it) => sum + (it?.product?.priceCents ?? 0) * (it.quantity ?? 0), 0);
}

/** Nearest $5 (so it ends in 0 or 5); halves round up. */
export function roundToFiveDollars(cents) {
  return Math.round(cents / 500) * 500;
}

/** Regular total less discountPct %, rounded to the nearest $5 (no discount → exact total). */
export function discountedPackageCents(regularCents, discountPct) {
  if (!(discountPct > 0)) return regularCents;
  return roundToFiveDollars((regularCents * (100 - discountPct)) / 100);
}

/** The price a package sells for. pkg: { discountPct, priceCents, items } */
export function packagePriceCents(pkg) {
  if (pkg.discountPct == null) return pkg.priceCents;
  return discountedPackageCents(packageRegularCents(pkg.items), pkg.discountPct);
}

/** One line per item for the package card, e.g. "Plastic Folding Chairs x 72". */
export function packageIncludes(pkg) {
  const items = sortPackageItems(pkg.items);
  if (items.length === 0) return Array.isArray(pkg.includesDisplay) ? pkg.includesDisplay : [];
  return items.map((it) => (it.quantity > 1 ? `${it.product.name} x ${it.quantity}` : it.product.name));
}
