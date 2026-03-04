import { Resend } from 'resend';
import { saveDeliveryState } from './report-store.js';

function getDeliveryWebhookUrl() {
  return process.env.REPORT_DELIVERY_WEBHOOK_URL?.trim() || '';
}

function getDeliveryAuthToken() {
  return process.env.REPORT_DELIVERY_AUTH_TOKEN?.trim() || '';
}

function getResendApiKey() {
  return process.env.RESEND_API_KEY?.trim() || '';
}

function getResendFromEmail() {
  return process.env.RESEND_FROM_EMAIL?.trim() || 'onboarding@resend.dev';
}

function buildEmailHtml(order, reportUrl) {
  const fixes = Array.isArray(order.report?.fixes) ? order.report.fixes.slice(0, 3) : [];
  const fixItems = fixes.map((fix) => `<li>${fix.title}</li>`).join('');

  return `
    <p>Your PlateCheck audit for <strong>${order.domain}</strong> is ready.</p>
    <p><a href="${reportUrl}">Open your full report</a></p>
    <p><strong>Top priorities:</strong></p>
    <ul>${fixItems || '<li>Open the report to see your recommendations.</li>'}</ul>
  `.trim();
}

export function buildReportUrl(baseUrl, sessionId) {
  const url = new URL('/?view=report', baseUrl);
  url.searchParams.set('session_id', sessionId);
  return url.toString();
}

export function shouldAttemptDelivery(order) {
  return Boolean(
    order?.report &&
      order.paymentStatus === 'paid' &&
      order.deliveryStatus !== 'sent' &&
      order.deliveryAttempts < 5
  );
}

export async function deliverAuditReport({ order, baseUrl }) {
  if (!order?.report) {
    return {
      attempted: false,
      status: order?.deliveryStatus || 'pending',
      error: 'A generated report is required before delivery.'
    };
  }

  const reportUrl = buildReportUrl(baseUrl, order.sessionId);
  const resendApiKey = getResendApiKey();
  const resendFrom = getResendFromEmail();
  const attemptedAt = new Date().toISOString();

  if (resendApiKey) {
    try {
      const resend = new Resend(resendApiKey);
      const result = await resend.emails.send({
        from: resendFrom,
        to: order.email,
        subject: `Your PlateCheck audit for ${order.domain} is ready`,
        html: buildEmailHtml(order, reportUrl)
      });

      if (result?.error) {
        throw new Error(result.error.message || 'Unknown Resend API error');
      }

      await saveDeliveryState({
        sessionId: order.sessionId,
        status: 'sent',
        provider: 'resend',
        error: '',
        attemptedAt,
        sentAt: attemptedAt
      });

      return {
        attempted: true,
        status: 'sent',
        reportUrl,
        error: ''
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Resend delivery error';

      await saveDeliveryState({
        sessionId: order.sessionId,
        status: 'failed',
        provider: 'resend',
        error: message,
        attemptedAt
      });

      return {
        attempted: true,
        status: 'failed',
        reportUrl,
        error: message
      };
    }
  }

  const webhookUrl = getDeliveryWebhookUrl();

  if (!webhookUrl) {
    if (order.deliveryStatus !== 'pending_manual') {
      await saveDeliveryState({
        sessionId: order.sessionId,
        status: 'pending_manual',
        provider: 'manual',
        error: 'REPORT_DELIVERY_WEBHOOK_URL is not configured.',
        attemptedAt: new Date().toISOString(),
        incrementAttempts: false
      });
    }

    return {
      attempted: false,
      status: 'pending_manual',
      reportUrl,
      error: 'REPORT_DELIVERY_WEBHOOK_URL is not configured.'
    };
  }

  const headers = {
    'content-type': 'application/json'
  };
  const authToken = getDeliveryAuthToken();

  if (authToken) {
    headers.authorization = `Bearer ${authToken}`;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        type: 'platecheck.audit.ready',
        email: order.email,
        domain: order.domain,
        sessionId: order.sessionId,
        reportUrl,
        subject: `Your PlateCheck audit for ${order.domain} is ready`,
        summary: order.report.summary,
        score: order.report.score,
        topFixes: Array.isArray(order.report.fixes) ? order.report.fixes.slice(0, 3) : []
      })
    });

    if (!response.ok) {
      const error = `Delivery webhook returned HTTP ${response.status}.`;
      await saveDeliveryState({
        sessionId: order.sessionId,
        status: 'failed',
        provider: 'webhook',
        error,
        attemptedAt
      });

      return {
        attempted: true,
        status: 'failed',
        reportUrl,
        error
      };
    }

    await saveDeliveryState({
      sessionId: order.sessionId,
      status: 'sent',
      provider: 'webhook',
      error: '',
      attemptedAt,
      sentAt: attemptedAt
    });

    return {
      attempted: true,
      status: 'sent',
      reportUrl,
      error: ''
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown delivery error';

    await saveDeliveryState({
      sessionId: order.sessionId,
      status: 'failed',
      provider: 'webhook',
      error: message,
      attemptedAt
    });

    return {
      attempted: true,
      status: 'failed',
      reportUrl,
      error: message
    };
  }
}
