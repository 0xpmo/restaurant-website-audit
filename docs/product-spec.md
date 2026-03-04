# Product Spec

## v0 Goal

Launch the fastest credible version of a paid website audit product for restaurants, validate demand, and get the first paying customer before building heavy automation.

This is a sales funnel first and a software product second.

## Target Customer

- Independent restaurant owners
- Small local restaurant groups
- Owners with an existing website that may be underperforming

Initial niche:
- Restaurants first

Secondary niche after validation:
- Coffee shops using the same core product with minor rubric changes

## Core Offer

### Free Offer

`2-Fix Website Preview`

What the user submits:
- Website domain
- Email address

What we analyze:
- Homepage only

What they receive:
- 2 short, specific findings
- 1 visual or usability issue
- 1 conversion or trust issue
- A short explanation of why each issue may be hurting orders, reservations, calls, or visits

Purpose:
- Prove value quickly
- Capture email
- Create urgency for the paid upgrade

### Paid Offer

`$29 Full Restaurant Website Audit`

What we analyze:
- Homepage
- Menu page
- Contact, order, or reservations page

Hard limit:
- 3 pages max for v0

What they receive:
- Overall score out of 100
- Top 5 prioritized fixes
- Why each fix matters for conversions
- Mobile-specific notes
- Suggested replacement copy for headline and primary CTA
- Recommended homepage structure
- Clear next step CTA to buy implementation help later

Delivery target:
- Immediate if automated enough
- Otherwise within 24 hours in the first manual phase

## Product Promise

Primary positioning:
- See why your restaurant website is losing online orders.

Supporting positioning:
- Get 5 fixes in 5 minutes.
- Find the friction stopping visitors from ordering, reserving, or calling.
- Get a practical conversion audit, not generic design advice.

## Audit Rubric

Every finding must tie back to one or more business outcomes:
- Online orders
- Reservations
- Phone calls
- Menu views
- Directions or in-person visits

### Core Checks

1. CTA clarity
- Is `Order`, `Reserve`, or `Call` visible above the fold?
- Is the primary action obvious within a few seconds?

2. Essential information visibility
- Are hours easy to find?
- Is location visible?
- Is the menu easy to access?

3. Mobile usability
- Is text readable on mobile?
- Are buttons large and easy to tap?
- Is the layout crowded or broken?

4. Trust and credibility
- Are photos helping or hurting?
- Is the site current and believable?
- Are reviews, social proof, or basic trust signals present?

5. Friction to action
- How many steps before a customer can order, reserve, or call?
- Are there dead ends or buried links?

6. Messaging clarity
- Does the homepage quickly explain what the business offers?
- Is the copy generic, confusing, or weak?

## Free Preview Output

The free preview should be useful but incomplete.

### Output Format

- Short heading: `2 quick issues we found`
- Finding 1: visual or UX issue
- Finding 2: conversion or trust issue
- One-line upgrade CTA

### Example Preview

1. Your primary order action is buried below the fold, so mobile visitors may not see how to place an order right away.
2. Your hours and location are not immediately visible on the homepage, which adds friction for first-time visitors deciding whether to visit.

Upgrade CTA:
- Unlock the full audit for $29 and get the top 5 fixes, mobile notes, and exact copy improvements.

## Paid Audit Output

### Report Sections

1. Summary
- Business domain
- Audit date
- Overall score out of 100
- One-sentence diagnosis

2. Top 5 Fixes
- Ranked from highest to lowest impact
- Each includes:
  - Issue
  - Why it hurts conversions
  - Recommended fix

3. Mobile Review
- Fast notes on readability, tap targets, CTA visibility, and layout friction

4. Copy Recommendations
- Suggested hero headline
- Suggested subheading
- Suggested primary CTA label

5. Recommended Homepage Structure
- Simple section order for a stronger homepage:
  - Hero with clear CTA
  - Hours and location
  - Featured menu items or signature dishes
  - Social proof
  - Final CTA

6. Upgrade Path
- Optional CTA for implementation help:
  - Want us to fix these issues for you?

## Landing Page Messaging

### Hero

Headline:
- See why your restaurant website is losing online orders

Subheadline:
- Enter your domain to get a free 2-fix preview. Upgrade for a full $29 audit with 5 conversion-focused fixes.

Primary CTA:
- Get My Free Preview

### Value Props

- Built for restaurant websites
- Focused on orders, reservations, calls, and visits
- Actionable fixes, not vague AI advice

### Paid Upgrade Copy

- Unlock the full audit for $29
- Get a score, 5 fixes, mobile notes, and exact copy suggestions

### Trust Copy

- Built for small restaurant owners
- Fast turnaround
- No redesign commitment required

## User Flow

1. Visitor lands on landing page
2. Visitor enters domain and email
3. System analyzes homepage
4. Free 2-fix preview is shown
5. Visitor clicks upgrade CTA
6. Visitor pays $29 via Stripe
7. Full audit is generated for up to 3 pages
8. Audit is shown on a results page and optionally emailed
9. User sees optional implementation upsell

## Fulfillment Model For v0

Phase 1 should be concierge or semi-manual.

That means:
- The landing page and payment flow are real
- The free preview can be partly automated
- The full audit can be generated with internal review before delivery

Reason:
- Faster launch
- Better quality control
- Easier prompt tuning
- Lower engineering risk before proving demand

## Success Criteria For v0

- First paying customer
- At least 5 completed paid audits
- At least 20 free previews submitted
- Evidence that users understand the offer and value proposition

## Explicitly Out Of Scope

Do not build these before validation:
- Full website builder
- Full account system
- Deep SEO tooling
- Full-site crawling without limits
- Custom design generation
- Coffee shop-only fork
- Resume product
