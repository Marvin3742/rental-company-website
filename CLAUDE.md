# Solimar Event Rentals: www.solimareventrentals.com

This is the live site for a family-owned party and event rental business in Naples, FL. It does online booking with Stripe and has an admin panel. The owner commits straight to `main`, and pushing to `main` deploys to Vercel.

## Hard rules
- **The local `.env` `DATABASE_URL` points at the PRODUCTION database.**
  - Never run `prisma migrate`, `db push`, `db:seed`, `prisma/clear-bookings.mjs`, or any write-path script or test against it.
  - Test DB code against a throwaway local Postgres or PGlite.
  - Migrations need the owner's explicit OK.
  - Read-only queries are fine only when asked.
- **Vercel Hobby plan limit: 12 serverless functions, and `api/` is at 12/12.** Never add a file under `api/`.
  - Add admin endpoints as a handler in `lib/server/admin/` and register them in `api/admin/[route].js`.
  - Put other logic in an existing function.
- Never print env values. `.env.production` is committed on purpose: it holds only the public analytics and Ads IDs.
- Don't put the owner's personal name on the site or in commit messages.
- No bounce houses: the business doesn't rent them.

## Stack
- React 19 + Vite 8 SPA, react-router 7, zustand (cart), react-helmet-async (SEO). CSS sits beside each component, and design tokens are in `src/styles/tokens.css`.
- Backend: Vercel functions in `api/`, with the actual logic in `lib/server/`.
- Database: Prisma 6 + Postgres. Payments: Stripe (Checkout + webhook). Email: Resend. Images: Vercel Blob.
- `dev-api-plugin.js` serves `api/*` during `npm run dev`, so the Vercel CLI isn't needed. It mimics `req.query` and `res.json`.

## Commands
- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm test`: uses `node --test tests/**/*.test.js`. Tests are pure unit tests with no DB.

## Layout
```
src/pages/            public pages (Home, Rentals, Cart, Checkout, Booking success/cancelled, About/FAQ, Privacy, Gallery)
src/pages/admin/      admin SPA at /admin/*. AdminApp + panels: Bookings, ManualBookingForm, Inventory, Packages, Discounts, Blackouts, Settings
src/components/       UI by area (home, packages, inventory, cart, layout, ui)
src/data/             static copy: content.js (homepage sections, Popular Items slugs), business.js (phone, hours, area), faqs.js
src/lib/              shared client+server logic (see "Pricing" below), admin.js = admin API client, analytics.js = GA4/Ads
src/store/            cart.js (persisted zustand, prices in cents, display-only), toast.js
api/                  12 functions: products, packages, settings, availability, delivery-quote, discount-quote,
                      checkout, bookings/[id], webhooks/stripe, cron/release-holds, admin/[route], admin/upload
lib/server/           booking.js (holds), availability.js, delivery.js, discounts.js, email.js, stripe.js, auth.js, http.js, rate-limit.js, zipAreas.js
lib/server/admin/     one handler per admin route (bookings, products, packages, discounts, blackouts, settings, availability, login/logout/me)
prisma/               schema.prisma, migrations/, seed*.{mjs,js,json}, create-admin.mjs
```

## Data model (`prisma/schema.prisma`)
- **Product**: inventory item with a stock count, unit, and category.
- **Package** and **PackageItem**: bundles of products.
  - If `discountPct` is set, the price is the items' regular prices less that %, rounded to the nearest $5 (`src/lib/packagePricing.js`).
  - If it's null, `priceCents` is a custom price.
- **Booking**:
  - `source` is WEB or MANUAL;
  - `status`;
  - `totalCents`, `discountCents`, `taxCents`;
  - `eventDate`;
  - delivery address fields;
  - `adminNote`;
  - `paymentMethod`;
  - ad click ID: `clickId` plus `clickIdType` (gclid, gbraid or wbraid).
- **BookingLine**: `productId` and `sourcePackageId`, `quantity`, `unitPriceCents`, `lineType`.
- **Reservation**: holds stock for a date window. Expired holds are released by a daily cron at 06:00 UTC.
- **DiscountCode**, **Blackout** (blocked dates), **Setting** (key/value), and **AdminUser**.

## Booking and pricing flow
- **The server always recomputes prices.** Client amounts are ignored.
- `lib/server/booking.js` `createBookingHold()`:
  - locks product rows (`SELECT … FOR UPDATE`) before re-checking availability, which prevents overselling;
  - then creates a Stripe Checkout session;
  - `api/webhooks/stripe.js` confirms the booking afterwards.
- **Totals:**
  - WEB bookings: `totalCents` is pre-tax, and `taxCents` is stored separately.
  - MANUAL bookings put the tax inside `totalCents`.
- **Shared pure modules in `src/lib/`,** used by both client and server and covered by `tests/`:
  - `packagePricing.js`
  - `salesTax.js`: Florida tax by delivery county, with a ZIP-code fallback. Recheck the rates each December.
  - `smallOrderFee.js`
  - `settingsCopy.js`
- **Settings** come from `/api/settings`. They include the deposit % (0 means no deposit, an ongoing experiment), the delivery fee, and the small-order threshold and fee. All are editable in the admin Settings panel.
- **Delivery quote and service area:** `lib/server/delivery.js`, `zipAreas.js`.

## Admin auth
- `lib/server/auth.js` sets a JWT cookie with an 8-hour max age (`MAX_AGE_SECONDS`).
- There is one admin user, created via `npm run admin:create` from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Don't run that against prod without the owner's OK.

## Analytics
- `src/lib/analytics.js` loads GA4 and Google Ads.
- `trackBooking()` sends the purchase and Ads conversion once per booking (deduplicated via localStorage).
- Taps on any `tel:` link send `phone_click` and the Ads call conversion.
- Any browser that opens `/admin` gets `localStorage.solimar_internal`, which stops tracking on that device.

## Conventions
- Keep money in integer cents.
- Keep diffs minimal and edit with the Edit tool. PowerShell `Set-Content` rewrites line endings and BOM.
- Commit messages are short: `Area: what changed` (e.g. `Checkout: …`, `Packages: …`, `Home: …`).
