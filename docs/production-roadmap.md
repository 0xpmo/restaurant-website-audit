# Production Roadmap

## Current Status

The project is now a functional pre-production MVP.

Working today:
- landing page with free preview submission
- local lead capture and storage
- hidden admin lead feed
- Stripe checkout session creation
- paid report route
- live heuristic audit engine
- optional browser-rendered scanning
- evidence-backed findings
- `Pages reviewed` section
- screenshot capture when browser rendering succeeds

Good enough for:
- local testing
- manual QA
- early customer validation

Not fully production-ready yet because:
- storage is now SQLite-backed, but not yet on a hosted production database
- email delivery is wired through a delivery webhook, but not yet connected to a real mail provider
- payment state is now webhook-capable, but still needs live-mode Stripe QA
- browser rendering is still inconsistent on harder domains
- recommendation quality still needs more differentiation on strong sites

## What Is Left Before Production

### 1. Recommendation Quality

Still needed:
- make recommendations feel less templated on strong sites
- improve differentiation across independent restaurants, chains, and modern DTC-style brands
- tighten address, hours, and multi-location logic
- keep evidence snippets specific and credible

Success looks like:
- audits on several real sites feel worth paying for without manual editing

### 2. Browser Rendering And Screenshots

Still needed:
- improve browser-render reliability on slow or protected sites
- reduce browser timeouts
- increase screenshot success rate
- keep good fallback behavior when screenshots fail

Success looks like:
- screenshots appear on a meaningful share of real reports

### 3. Data Layer

Shipped now:
- leads, reports, and checkout state are persisted in SQLite
- legacy JSON preview/report records are migrated into the database on first access
- delivery state is tracked alongside each paid order

Still needed:
- move the SQLite data layer to hosted Postgres for production
- add richer admin filtering, history, and operational views

Recommended path:
- hosted Postgres first

### 4. Delivery

Shipped now:
- paid report delivery can be triggered automatically through a configurable webhook
- sent/failed/manual delivery state is tracked in storage

Still needed:
- connect the delivery webhook to a real email provider or automation
- optionally email free-preview follow-up

Success looks like:
- every paid user receives the report without manual intervention

### 5. Payments Hardening

Shipped now:
- Stripe webhook handling is in place
- server-side payment state is persisted independently of the redirect
- failed/expired checkout states can be recorded

Still needed:
- test the live-mode Stripe flow end to end
- monitor webhook failures and replay behavior in production

Success looks like:
- payment-to-report flow is robust even if the redirect flow is interrupted

### 6. Deployment And Ops

Still needed:
- deploy to the target host
- verify env vars in production
- verify static screenshot serving in production
- add basic logging and error visibility
- run end-to-end QA on the deployed app

Success looks like:
- the app can handle real traffic and failures are diagnosable quickly

### 7. Go To Market

Still needed:
- identify target restaurants
- run outbound with real previews
- collect qualitative feedback
- refine pricing and upsell offers

Success looks like:
- first paying customers come through a repeatable acquisition path

## Recommended Order From Here

1. Improve recommendation specificity on strong live sites.
2. Improve browser-render reliability and screenshot success rate.
3. Move SQLite storage to hosted Postgres.
4. Connect report delivery to a real email provider.
5. Run live Stripe webhook/payment QA.
6. Deploy and run production QA.
7. Start outreach and customer acquisition.

## Fastest Path To First Paying Customers

If the goal is speed:

1. Keep the current funnel.
2. Improve recommendation quality just enough that the report feels premium.
3. Enable screenshots on as many sites as possible.
4. Manually QA paid reports if needed.
5. Start outreach before every backend system is perfect.
