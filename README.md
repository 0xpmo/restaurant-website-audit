# Restaurant Website Audit

Lean MVP for a paid website audit product aimed at restaurant owners.

Initial offer:
- Free `2-Fix Website Preview`
- Paid `$29 Full Restaurant Website Audit`

Core promise:
- See why your restaurant website is losing online orders.
- Get 5 fixes in 5 minutes.

## Quick Start

1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env` and add a real `STRIPE_SECRET_KEY` when you are ready to take payments.
3. Start the app:
   `npm run dev`

The dev command starts:
- the Vite frontend
- the local Express API

When Node supports `node:sqlite`, leads, checkout state, and reports are stored in `data/platecheck.db`. On older Node versions, the app falls back to JSON files in `data/`.

## Fixture Testing

Run the local fixture suite:

`npm run audit:fixtures`

This evaluates the audit engine against three controlled homepage fixtures:
- a stronger restaurant homepage
- a weaker homepage
- a JavaScript-shell homepage with very little server-rendered content

Use this before changing heuristics so you can see whether calibration is improving or regressing.

The current report output now includes evidence lines under each finding so the recommendations are tied back to concrete signals the scanner detected.

## Production Run

1. Build the frontend:
   `npm run build`
2. Start the unified server:
   `npm run start`

In production, the Express app serves both:
- the built frontend from `dist/`
- the API routes from `server/index.js`

## Deployment

This repo includes [render.yaml](./render.yaml) for a simple Render deployment.

Required environment variables:
- `APP_URL`
- `STRIPE_SECRET_KEY`

Optional environment variables:
- `STRIPE_WEBHOOK_SECRET`
- `REPORT_DELIVERY_WEBHOOK_URL`
- `REPORT_DELIVERY_AUTH_TOKEN`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `PLAYWRIGHT_EXECUTABLE_PATH`

If `PLAYWRIGHT_EXECUTABLE_PATH` is set, the analyzer will try to render pages in a real headless browser before falling back to plain HTML fetching. This improves results for JavaScript-heavy sites.

If `STRIPE_WEBHOOK_SECRET` is set, the app can confirm paid checkout sessions server-side via `/api/stripe/webhook` instead of relying only on the customer redirect.

If `RESEND_API_KEY` is set, paid reports are emailed directly through Resend (set `RESEND_FROM_EMAIL` to a verified sender in production).

If `RESEND_API_KEY` is not set but `REPORT_DELIVERY_WEBHOOK_URL` is set, the app will POST paid-report delivery payloads there so you can hand off email sending to your own automation.

When browser rendering is available, the paid report can also capture and display page screenshots in the `Pages reviewed` section as visual proof.

## Internal Routes

- Landing page: `/`
- Lead feed: `/?admin=1`
- Paid audit report example: `/?view=report&domain=mariaspizza.com`

## Working Notes

- Current handoff and testing notes: [docs/session-handoff.md](./docs/session-handoff.md)
- Production roadmap and remaining work: [docs/production-roadmap.md](./docs/production-roadmap.md)

Primary docs:
- [Product Spec](./docs/product-spec.md)
- [Build Checklist](./docs/build-checklist.md)
- [Production Roadmap](./docs/production-roadmap.md)
