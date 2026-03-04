import 'dotenv/config';
import express from 'express';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Stripe from 'stripe';
import { buildAuditReport, buildPreviewResult } from './report-builder.js';
import { buildReportUrl, deliverAuditReport, shouldAttemptDelivery } from './report-delivery.js';
import {
  getOrderBySessionId,
  getReportBySessionId,
  saveCheckoutSessionRecord,
  saveReportRecord
} from './report-store.js';
import { listPreviewRequests, normalizeDomain, savePreviewRequest, validateEmail } from './preview-store.js';
import { getScreenshotsDirectory } from './screenshot-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDirectory = path.resolve(__dirname, '../dist');
const indexFile = path.join(distDirectory, 'index.html');

const app = express();
const port = Number(process.env.PORT || 8787);
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

function getBaseUrl(request) {
  return process.env.APP_URL || request.headers.origin || `http://localhost:${port}`;
}

function getStripeWebhookSecret() {
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
}

function getTextValue(input) {
  return typeof input === 'string' ? input.trim() : '';
}

function getStripePaymentIntentId(session) {
  if (typeof session.payment_intent === 'string') {
    return session.payment_intent;
  }

  if (session.payment_intent && typeof session.payment_intent.id === 'string') {
    return session.payment_intent.id;
  }

  return '';
}

function normalizePaymentStatus(session) {
  if (session.payment_status === 'paid') {
    return 'paid';
  }

  if (session.payment_status === 'unpaid') {
    return 'unpaid';
  }

  if (typeof session.payment_status === 'string' && session.payment_status) {
    return session.payment_status;
  }

  return 'pending';
}

function normalizeCheckoutStatus(session) {
  if (typeof session.status === 'string' && session.status) {
    return session.status;
  }

  return session.payment_status === 'paid' ? 'complete' : 'open';
}

async function distExists() {
  try {
    await access(indexFile);
    return true;
  } catch (_error) {
    return false;
  }
}

async function ensureReportForSession(session, baseUrl, options = {}) {
  const sessionId = getTextValue(session.id);
  const domain = normalizeDomain(getTextValue(session.metadata?.domain));
  const email = getTextValue(
    session.metadata?.email || session.customer_details?.email || session.customer_email
  ).toLowerCase();

  if (!sessionId || !domain || !email) {
    throw new Error('The checkout session is missing the saved domain or email metadata.');
  }

  const paymentStatus = normalizePaymentStatus(session);
  const checkoutStatus = normalizeCheckoutStatus(session);
  const now = new Date().toISOString();

  await saveCheckoutSessionRecord({
    sessionId,
    domain,
    email,
    createdAt: now,
    checkoutStatus,
    paymentStatus,
    checkoutUrl: getTextValue(session.url),
    stripePaymentIntentId: getStripePaymentIntentId(session),
    stripeCustomerEmail: getTextValue(session.customer_email || session.customer_details?.email).toLowerCase(),
    paidAt: paymentStatus === 'paid' ? now : '',
    lastEventId: getTextValue(options.eventId)
  });

  let order = await getOrderBySessionId(sessionId);

  if (paymentStatus === 'paid' && !order?.report) {
    const report = await buildAuditReport(domain);
    order = await saveReportRecord({
      sessionId,
      domain,
      email,
      createdAt: order?.createdAt || now,
      checkoutStatus,
      paymentStatus,
      checkoutUrl: getTextValue(session.url),
      stripePaymentIntentId: getStripePaymentIntentId(session),
      stripeCustomerEmail: getTextValue(session.customer_email || session.customer_details?.email).toLowerCase(),
      paidAt: paymentStatus === 'paid' ? now : '',
      lastEventId: getTextValue(options.eventId),
      report
    });
  }

  if (paymentStatus === 'paid' && order && shouldAttemptDelivery(order)) {
    await deliverAuditReport({
      order,
      baseUrl
    });
    order = await getOrderBySessionId(sessionId);
  }

  return {
    order,
    reportUrl: buildReportUrl(baseUrl, sessionId)
  };
}

async function handleStripeEvent(event, request) {
  const session = event.data?.object;

  if (!session || typeof session !== 'object') {
    return;
  }

  const baseUrl = getBaseUrl(request);

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    await ensureReportForSession(session, baseUrl, { eventId: event.id });
    return;
  }

  if (event.type === 'checkout.session.async_payment_failed' || event.type === 'checkout.session.expired') {
    await saveCheckoutSessionRecord({
      sessionId: getTextValue(session.id),
      domain: normalizeDomain(getTextValue(session.metadata?.domain)),
      email: getTextValue(session.metadata?.email).toLowerCase(),
      checkoutStatus: event.type === 'checkout.session.expired' ? 'expired' : normalizeCheckoutStatus(session),
      paymentStatus: event.type === 'checkout.session.expired' ? 'expired' : 'failed',
      checkoutUrl: getTextValue(session.url),
      stripePaymentIntentId: getStripePaymentIntentId(session),
      stripeCustomerEmail: getTextValue(session.customer_email || session.customer_details?.email).toLowerCase(),
      lastEventId: event.id
    });
  }
}

app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), async (request, response) => {
  if (!stripe) {
    response.status(503).json({
      error: 'Stripe is not configured yet. Add STRIPE_SECRET_KEY before enabling webhooks.'
    });
    return;
  }

  const webhookSecret = getStripeWebhookSecret();

  if (!webhookSecret) {
    response.status(503).json({
      error: 'Stripe webhooks are not configured yet. Add STRIPE_WEBHOOK_SECRET first.'
    });
    return;
  }

  const signature = typeof request.headers['stripe-signature'] === 'string' ? request.headers['stripe-signature'] : '';

  if (!signature) {
    response.status(400).json({ error: 'Missing Stripe signature.' });
    return;
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(request.body, signature, webhookSecret);
  } catch (error) {
    response.status(400).json({
      error: `Invalid Stripe webhook signature: ${error instanceof Error ? error.message : 'Unknown error'}`
    });
    return;
  }

  try {
    await handleStripeEvent(event, request);
    response.json({ received: true });
  } catch (error) {
    console.error('Failed to process Stripe webhook', error);
    response.status(500).json({ error: 'Could not process the Stripe webhook.' });
  }
});

app.use(express.json());
app.use('/generated-assets/screenshots', express.static(getScreenshotsDirectory()));

app.get('/api/health', (_request, response) => {
  response.json({ ok: true });
});

app.post('/api/preview-request', async (request, response) => {
  const domain = typeof request.body?.domain === 'string' ? request.body.domain : '';
  const email = typeof request.body?.email === 'string' ? request.body.email : '';

  try {
    const record = await savePreviewRequest({
      domain,
      email,
      source: 'landing-page'
    });
    const preview = await buildPreviewResult(record.domain);

    response.status(201).json({
      ok: true,
      requestId: record.id,
      savedAt: record.createdAt,
      preview
    });
  } catch (error) {
    if (error.statusCode) {
      response.status(error.statusCode).json({ error: error.message });
      return;
    }

    console.error('Failed to save preview request', error);
    response.status(500).json({ error: 'Could not save the preview request.' });
  }
});

app.get('/api/admin/preview-requests', async (request, response) => {
  const rawLimit = Number(request.query.limit || 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 50;

  try {
    const records = await listPreviewRequests(limit);
    response.json({
      ok: true,
      records
    });
  } catch (error) {
    console.error('Failed to list preview requests', error);
    response.status(500).json({ error: 'Could not load preview requests.' });
  }
});

app.post('/api/create-checkout-session', async (request, response) => {
  if (!stripe) {
    response.status(503).json({
      error: 'Stripe is not configured yet. Add STRIPE_SECRET_KEY before taking payments.'
    });
    return;
  }

  const domain = typeof request.body?.domain === 'string' ? normalizeDomain(request.body.domain) : '';
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';

  if (!domain.includes('.') || domain.length < 4) {
    response.status(400).json({ error: 'Enter a valid website domain before checkout.' });
    return;
  }

  if (!validateEmail(email)) {
    response.status(400).json({ error: 'Enter a valid email address before checkout.' });
    return;
  }

  const origin = getBaseUrl(request);
  const successUrl = `${origin}/?view=report&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${origin}/?checkout=cancel`;

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: email,
      success_url: successUrl,
      cancel_url: cancelUrl,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: 2900,
            product_data: {
              name: 'PlateCheck Full Restaurant Website Audit',
              description: 'Three-page conversion audit with five prioritized fixes'
            }
          }
        }
      ],
      metadata: {
        domain,
        email,
        product: 'full-restaurant-audit'
      }
    });

    await saveCheckoutSessionRecord({
      sessionId: session.id,
      domain,
      email,
      createdAt: new Date().toISOString(),
      checkoutStatus: normalizeCheckoutStatus(session),
      paymentStatus: normalizePaymentStatus(session),
      checkoutUrl: getTextValue(session.url),
      stripePaymentIntentId: getStripePaymentIntentId(session),
      stripeCustomerEmail: getTextValue(session.customer_email).toLowerCase()
    });

    response.json({
      ok: true,
      url: session.url
    });
  } catch (error) {
    console.error('Failed to create checkout session', error);
    response.status(500).json({ error: 'Could not start checkout.' });
  }
});

app.get('/api/report', async (request, response) => {
  const sessionId = typeof request.query.session_id === 'string' ? request.query.session_id : '';
  const domain = typeof request.query.domain === 'string' ? normalizeDomain(request.query.domain) : '';

  if (sessionId) {
    try {
      const cachedRecord = await getReportBySessionId(sessionId);

      if (cachedRecord?.report) {
        if (shouldAttemptDelivery(cachedRecord)) {
          await deliverAuditReport({
            order: cachedRecord,
            baseUrl: getBaseUrl(request)
          });
        }

        response.json({
          ok: true,
          report: cachedRecord.report,
          source: 'cache'
        });
        return;
      }

      if (!stripe) {
        response.status(503).json({
          error: 'Stripe is not configured yet. Add STRIPE_SECRET_KEY before loading paid reports.'
        });
        return;
      }

      const session = await stripe.checkout.sessions.retrieve(sessionId);
      const paymentStatus = normalizePaymentStatus(session);

      if (paymentStatus !== 'paid') {
        await saveCheckoutSessionRecord({
          sessionId: getTextValue(session.id),
          domain: normalizeDomain(getTextValue(session.metadata?.domain)),
          email: getTextValue(session.metadata?.email).toLowerCase(),
          checkoutStatus: normalizeCheckoutStatus(session),
          paymentStatus,
          checkoutUrl: getTextValue(session.url),
          stripePaymentIntentId: getStripePaymentIntentId(session),
          stripeCustomerEmail: getTextValue(session.customer_email || session.customer_details?.email).toLowerCase()
        });

        response.status(402).json({ error: 'Payment has not been completed for this report yet.' });
        return;
      }

      const { order } = await ensureReportForSession(session, getBaseUrl(request));

      if (!order?.report) {
        response.status(500).json({ error: 'The paid audit could not be generated.' });
        return;
      }

      response.json({
        ok: true,
        report: order.report,
        source: 'generated'
      });
      return;
    } catch (error) {
      console.error('Failed to load report by session', error);
      response.status(500).json({ error: 'Could not load the paid audit report.' });
      return;
    }
  }

  if (domain) {
    const report = await buildAuditReport(domain);

    response.json({
      ok: true,
      report,
      source: 'demo'
    });
    return;
  }

  response.status(400).json({ error: 'Provide a session_id or domain to load a report.' });
});

const hasDist = await distExists();

if (hasDist) {
  app.use(express.static(distDirectory));

  app.get(/^(?!\/api\/).*/, (_request, response) => {
    response.sendFile(indexFile);
  });
}

app.listen(port, () => {
  console.log(`PlateCheck server listening on http://localhost:${port}`);
});
