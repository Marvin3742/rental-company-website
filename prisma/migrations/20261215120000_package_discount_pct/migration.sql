-- Package prices follow their items: the items at regular prices, less
-- discountPct %, rounded to the nearest $5 (src/lib/packagePricing.js).
-- NULL = the package keeps a custom price (priceCents).
ALTER TABLE "Package" ADD COLUMN "discountPct" INTEGER;

-- Every existing package moves to the standard 10% package discount.
UPDATE "Package" SET "discountPct" = 10;

-- Store the new prices (the site recomputes them anyway; this keeps the
-- column in step). Same rounding as the code: nearest $5, halves up.
UPDATE "Package" p
SET "priceCents" = (FLOOR(sub.regular * 0.9 / 500.0 + 0.5) * 500)::int
FROM (
  SELECT pi."packageId", SUM(pr."priceCents" * pi."quantity") AS regular
  FROM "PackageItem" pi
  JOIN "Product" pr ON pr."id" = pi."productId"
  GROUP BY pi."packageId"
) sub
WHERE p."id" = sub."packageId";
