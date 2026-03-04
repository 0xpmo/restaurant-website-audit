# Session Handoff

## Current State

The MVP currently includes:
- a landing page with free preview capture
- local lead persistence
- a hidden admin lead feed
- a Stripe checkout path for the paid audit
- a server-side heuristic audit engine
- optional browser-rendered scanning via Playwright when `PLAYWRIGHT_EXECUTABLE_PATH` is configured
- local fixture tests for calibration
- evidence-backed findings
- a `Pages reviewed` section in the report
- screenshot support when browser rendering succeeds
- SQLite-backed persistence for leads, paid orders, and reports
- Stripe webhook support for server-side payment confirmation
- delivery-webhook support for automatic paid-report handoff

## Production Status

This is now a functional pre-production MVP.

It is good enough for:
- local testing
- manual QA
- early customer validation

It is not fully production-ready yet because:
- storage is database-backed locally, but not yet on a hosted production database
- email delivery needs a real provider wired to the delivery webhook
- payment handling now uses webhooks, but still needs live-mode QA
- browser rendering is still inconsistent on some domains
- recommendation quality still needs more differentiation on strong sites

## Latest Fixture Results

Command run:

`npm run audit:fixtures`

Results:

### Strong Fixture

- Score: `95/100`
- Good: the score is now appropriately high
- Good: the preview is now framed as optimization opportunities instead of false-problem warnings
- Current preview output:
  - `You can sharpen the hero message further`
  - `You can sell signature items more aggressively`

Interpretation:
- This is much better calibrated than before.
- The engine now treats strong pages as mostly healthy and offers lighter conversion improvements instead of invented critical issues.

### Weak Fixture

- Score: `38/100`
- Good: the score is appropriately low
- Good: the top issues are directionally correct
- Current top issues:
  - weak primary CTA
  - missing menu access
  - missing hours/location

Interpretation:
- The weak-site detection is already useful for a first heuristic pass.

### JS Shell Fixture

- Score: `38/100`
- Good: the system correctly recognizes a weak static shell when only minimal HTML is present
- Caveat: without Playwright enabled, JS-heavy real sites will often look like weak shells

Interpretation:
- Browser rendering is important for better accuracy on modern sites.

## Latest Live Benchmark Results

Domains tested:
- `gramercytavern.com`
- `olivegarden.com`
- `sweetgreen.com`

Current outcomes:

### Gramercy Tavern

- Score: `95/100`
- Preview:
  - `Your homepage message could explain the offer faster`
  - `You can sell signature items more aggressively`

Interpretation:
- This is a strong result overall.
- The homepage messaging critique is justified because the extracted meta description is unusually weak (`Danny Meyer`).

### Olive Garden

- Score: `96/100`
- Preview:
  - `You can sell signature items more aggressively`
  - `You can make location discovery even easier`

Interpretation:
- The earlier fetch failure is fixed.
- The system now treats Olive Garden as a strong multi-location site instead of a broken or unreachable one.

### sweetgreen

- Score: `96/100`
- Preview:
  - `You can sell signature items more aggressively`
  - `You can add one stronger closing push`

Interpretation:
- This is much more credible than the previous `100/100`.
- It still needs more differentiation from other strong sites, but it is directionally better.

## What Looks Good

- The funnel is now real enough to test:
  - lead capture
  - preview generation
  - report generation
  - checkout wiring
- The audit engine can produce specific findings tied to restaurant conversions
- The fixture suite gives us a repeatable way to improve calibration
- The strong fixture calibration is materially improved after the latest heuristic pass
- Strong-site recommendations are now more differentiated by site pattern (reservation-led, order-led, multi-location, brand-first copy)
- The live benchmark set is now much more stable and credible after fixing the request profile and timeout behavior
- Findings are now evidence-backed, which makes the audit feel much more like a real review and less like generic AI advice
- Reports now include a `Pages reviewed` section showing which pages were scanned and what signals were detected on each page
- The screenshot pipeline is now implemented and will populate the `Pages reviewed` section with page images when browser rendering is available
- Preview requests and paid reports no longer depend on JSON-file writes
- Paid checkout state can now be confirmed by Stripe webhooks and handed off to an external delivery workflow automatically

## What Still Needs Work

1. Keep improving screenshot success and browser-render reliability on slower or protected domains.
2. Improve address and hours detection accuracy on more varied real-world layouts.
3. Move from local SQLite to hosted Postgres for production.
4. Connect the delivery webhook to a real email provider.
5. Run live-mode Stripe webhook/payment QA.
6. Deploy and run full production QA.

## Recommended Next Steps

1. Keep testing against real live sites.
   - Submit several actual restaurant domains through the running app.
   - Compare whether the output feels credible or generic.
2. Configure real browser rendering locally.
   - Set `PLAYWRIGHT_EXECUTABLE_PATH` in `.env`, or rely on auto-detection if Chrome/Chromium is installed in a standard macOS path.
   - Re-test against a few real restaurant sites.
3. Validate screenshot capture in the report.
   - Confirm that the `Pages reviewed` cards show real page images instead of the fallback note.
4. Wire the delivery webhook to a real email provider.
5. Run a real Stripe webhook test in test mode.
6. Deploy and QA.
   - Verify the entire flow in the live environment.

## Fast Manual Test Flow

1. `npm run dev`
2. Open `http://localhost:5173/`
3. Submit a real restaurant domain + email
4. Open `http://localhost:5173/?admin=1`
5. Open `http://localhost:5173/?view=report&domain=restaurant.com`
6. Run `npm run audit:fixtures`
7. Trigger a Stripe test webhook to `/api/stripe/webhook`

## Prompt For A New Session

Use this to resume in a new session:

`Continue the PlateCheck MVP in /Users/patrickmorgan/Documents/cappuccin/restaurant-website-audit. Start by reading README.md, docs/session-handoff.md, and docs/production-roadmap.md. Then continue the highest-leverage production work left: improve recommendation specificity on strong sites, improve browser-render reliability and screenshot success, move storage to a database, and harden payments/delivery without asking me to restate context.`
