# THEVEGASCLOTHING

Mobile-first, editorial commerce application for THEVEGASCLOTHING. It has a fully usable local preview for shopping, custom design requests, account views and the operations dashboard, plus a Supabase schema and server-side payment architecture for production.

## What was found before implementation

The project contained a Git metadata directory, a Phase 01 MVP proposal, three logo files and 99 supplied brand/campaign/product images under `assets/`, but no existing application, framework, configuration or database connection. No supplied asset is overwritten. The live storefront maps the supplied logo, campaign photography, product imagery and social content through the central asset manifest.

## Run locally

Requires Node 20+.

```powershell
npm start
```

Open [http://localhost:4173](http://localhost:4173). Then run the checks with:

```powershell
npm run lint
npm test
```

The local preview uses browser storage so that cart, order, request, announcement and product-management interactions work without a backend. It is intentionally not an authentication or payment substitute.

## Application map

- `/` — editorial homepage, signature collections, latest edit, custom-design feature and social gallery.
- `/collections/avant-garde`, `/collections/graphic-street-wear`, `/collections/silhouette-couture` — three independent collection landing pages and scoped product grids.
- `/shop` — catalogue with search, collection, size, colour, availability and sort filters.
- `/products/:slug` — gallery, deposit transparency, variants, bag and WhatsApp enquiry.
- `/cart`, `/checkout`, `/order/:reference` — persistent bag and order flow with delivery/collection, three payment choices and unique references.
- `/custom-design` — bespoke brief, measurement, multi-image reference and quotation-stage workflow intake.
- `/account` — account, orders and custom-request views.
- `/admin` — responsive operations preview. In the local preview use **Open local admin preview**; production access is locked down by the database role policy.

## Brand assets

[`src/assets.js`](src/assets.js) is the single media manifest for site imagery. It currently maps the supplied `assets/logos/file_0000000079c48211a94c3e0e2613531b.png` brand wordmark and selected files from `assets/brand/`. Replace a selected path there if a different approved campaign or product angle is preferred; preserve the original logo proportions.

Product and campaign media in Supabase should be uploaded to the private `product-media` bucket and referenced through signed URLs; do not make custom-request references public.

## Supabase production setup

1. Create a Supabase project, configure its Auth redirect URL to the deployed site, and apply [`supabase/migrations/001_initial.sql`](supabase/migrations/001_initial.sql).
2. Create the first administrator only from the database console, after that person has signed up:

   ```sql
   update public.user_roles
   set role = 'admin'
   where user_id = '<the-auth-user-id>';
   ```

3. Put the project URL and anon key in [`config.js`](config.js). These are public browser values. Keep `SUPABASE_SERVICE_ROLE_KEY`, `PAYFAST_MERCHANT_KEY` and `PAYFAST_PASSPHRASE` exclusively as Edge Function secrets.
4. Deploy `checkout-create`, `payfast-initiate` and `payfast-notify` from [`supabase/functions`](supabase/functions). Point PayFast’s notify URL to the deployed `payfast-notify` function.
5. Replace local-preview account forms with Supabase Auth calls and replace checkout’s local order writer with `checkout-create`; the function recalculates every price/deposit from database records and does not trust browser totals.

## Payments and security

- PayFast runs as hosted checkout. The initiation function creates the payment record server-side; the ITN verifies the signature, amount and PayFast server confirmation before a deposit is marked verified. Configure the published PayFast ITN IP allow-list at the hosting/CDN layer as well.
- Manual EFT proof is saved only as `submitted_for_review`; an administrator must explicitly verify it. No upload or WhatsApp action marks a payment successful.
- Row Level Security ensures customers can only read their own profiles, addresses, orders, payments, measurements and design requests. Product/content writes and role changes are administrator-only.
- Orders and payments have no client-side write policies; use Edge Functions with server-side validation.

## Credentials and external work still required

No Supabase project, deployment, PayFast merchant credentials, mail provider, production domain, logo or fashion media were provided. Those cannot be completed safely from this workspace. Before launch, configure Supabase Auth email templates and SMTP, private storage signed URLs, PayFast sandbox/live credentials and ITN allow-listing, a transactional email/WhatsApp provider, privacy/returns/shipping policy pages, analytics/cookie consent, image optimisation and a real device/checkout test pass.
