# Build Checklist

## Current Build Status

Already completed:
- product framing and pricing
- landing page
- free preview form
- lead capture
- admin lead feed
- Stripe checkout session creation
- report page
- live heuristic analyzer
- evidence-backed findings
- `Pages reviewed` section
- screenshot pipeline

Still pending before production:
- database storage
- automated email delivery
- Stripe webhook hardening
- better browser-render reliability
- stronger recommendation specificity
- deployment QA and monitoring

## Phase 1: Offer And Funnel

1. Finalize the product promise and pricing
2. Finalize the free preview and paid audit deliverables
3. Write the landing page copy
4. Create a simple brand direction and name for the product

## Phase 2: MVP Build

1. Build a landing page with:
- Hero
- Domain input
- Email capture
- Value props
- Upgrade path to the paid audit

2. Build the free preview flow:
- Submit domain
- Analyze homepage only
- Return 2 findings

3. Build the paid flow:
- Add Stripe checkout for the $29 audit
- Capture purchase and queue the audit
Remaining:
- add webhook-based payment confirmation

4. Build the report delivery:
- Render a simple report page
- Email the report link to the customer
Remaining:
- automate the email delivery path

## Phase 3: Internal Operations

1. Continue calibrating the audit rubric against real sites
2. Improve evidence and screenshot reliability
3. Move leads, purchases, and reports into a real database
4. Track report delivery state and failures

## Phase 4: Go To Market

1. Identify 25-50 local restaurants with weak websites
2. Run sample previews on their homepages
3. Send direct outreach with one real observation
4. Offer the free preview
5. Upsell the $29 audit

## Phase 5: Production Hardening

1. Deploy the app
2. Verify environment variables
3. Confirm screenshot serving works in production
4. Add basic logging and monitoring
5. Run full end-to-end payment and delivery QA

## Recommended v0 Stack

Use the simplest stack that gets us live fast:

1. Frontend:
- Next.js or a minimal React app

2. Payments:
- Stripe Checkout

3. Data:
- SQLite or a small hosted Postgres later

4. Delivery:
- Web results page first
- Email notification second

5. AI:
- One tightly controlled rubric-driven prompt pipeline

## First Build Milestone

The first milestone is not full automation.

It is:
- A live landing page
- Real domain submission
- Real payment link
- A repeatable way to deliver the audit

If that works, we can improve automation after the first sales.

## Immediate Next Build Tasks

1. Improve recommendation specificity on strong live sites
2. Improve screenshot success on harder domains
3. Move storage to a database
4. Add automated email delivery
5. Add Stripe webhook handling
6. Deploy and QA the production flow
7. Start manual outreach before buying ads
