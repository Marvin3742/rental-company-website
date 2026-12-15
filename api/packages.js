// GET /api/packages → active packages for public display (name, price, image, includes…).
// Makes the home + rentals pages reflect admin edits, just like /api/products.
// Price and the "includes" list come from the package's items (packagePricing).
import { withApi } from "../lib/server/http.js";
import { prisma } from "../lib/server/prisma.js";
import { packagePriceCents, packageRegularCents, packageIncludes } from "../src/lib/packagePricing.js";

export default withApi({
  async GET() {
    const packages = await prisma.package.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { items: { include: { product: true } } },
    });
    return packages.map((p) => ({
      slug: p.slug,
      name: p.name,
      priceCents: packagePriceCents(p),
      regularCents: packageRegularCents(p.items), // the items bought separately

      image: p.image,
      includes: packageIncludes(p),
      badge: p.badge,
      tagline: p.tagline,
    }));
  },
});
