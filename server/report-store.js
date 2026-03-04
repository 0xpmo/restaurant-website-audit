import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDatabase } from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDirectory = path.resolve(__dirname, '../data');
const ordersFile = path.join(dataDirectory, 'audit-orders.json');
const legacyReportsFile = path.join(dataDirectory, 'audit-reports.json');

function parseReport(value) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch (_error) {
    return null;
  }
}

function normalizeOptional(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function normalizeOrderRecord(row) {
  if (!row?.sessionId || !row?.domain || !row?.email) {
    return null;
  }

  return {
    sessionId: row.sessionId,
    domain: row.domain,
    email: row.email,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    checkoutStatus: row.checkoutStatus || 'created',
    paymentStatus: row.paymentStatus || 'pending',
    checkoutUrl: row.checkoutUrl || '',
    stripePaymentIntentId: row.stripePaymentIntentId || '',
    stripeCustomerEmail: row.stripeCustomerEmail || '',
    paidAt: row.paidAt || '',
    reportGeneratedAt: row.reportGeneratedAt || '',
    report: row.report || null,
    deliveryStatus: row.deliveryStatus || 'pending',
    deliveryProvider: row.deliveryProvider || '',
    deliveryAttempts: Number(row.deliveryAttempts || 0),
    deliveryLastAttemptAt: row.deliveryLastAttemptAt || '',
    deliverySentAt: row.deliverySentAt || '',
    deliveryError: row.deliveryError || '',
    lastEventId: row.lastEventId || ''
  };
}

function mapSqlOrderRow(row) {
  if (!row) {
    return null;
  }

  return {
    sessionId: row.session_id,
    domain: row.domain,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    checkoutStatus: row.checkout_status,
    paymentStatus: row.payment_status,
    checkoutUrl: row.checkout_url || '',
    stripePaymentIntentId: row.stripe_payment_intent_id || '',
    stripeCustomerEmail: row.stripe_customer_email || '',
    paidAt: row.paid_at || '',
    reportGeneratedAt: row.report_generated_at || '',
    report: parseReport(row.report_json),
    deliveryStatus: row.delivery_status,
    deliveryProvider: row.delivery_provider || '',
    deliveryAttempts: Number(row.delivery_attempts || 0),
    deliveryLastAttemptAt: row.delivery_last_attempt_at || '',
    deliverySentAt: row.delivery_sent_at || '',
    deliveryError: row.delivery_error || '',
    lastEventId: row.last_event_id || ''
  };
}

async function readLegacyReports() {
  try {
    const content = await readFile(legacyReportsFile, 'utf8');
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  }
}

async function readOrdersFromFile() {
  try {
    const content = await readFile(ordersFile, 'utf8');
    const parsed = JSON.parse(content);
    const rows = Array.isArray(parsed) ? parsed : [];
    return rows.map((row) => normalizeOrderRecord(row)).filter(Boolean);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  const legacyRows = await readLegacyReports();
  if (!legacyRows.length) {
    return [];
  }

  const migratedRows = legacyRows
    .map((row) => {
      if (!row?.sessionId || !row?.domain || !row?.email || !row?.createdAt || !row?.report) {
        return null;
      }

      return normalizeOrderRecord({
        sessionId: row.sessionId,
        domain: row.domain,
        email: row.email,
        createdAt: row.createdAt,
        updatedAt: row.createdAt,
        checkoutStatus: 'complete',
        paymentStatus: 'paid',
        paidAt: row.createdAt,
        reportGeneratedAt: row.createdAt,
        report: row.report,
        deliveryStatus: 'pending'
      });
    })
    .filter(Boolean);

  await writeOrdersToFile(migratedRows);
  return migratedRows;
}

async function writeOrdersToFile(rows) {
  await mkdir(dataDirectory, { recursive: true });
  await writeFile(ordersFile, JSON.stringify(rows, null, 2));
}

async function resolveSqlOrder(sessionId) {
  const database = await getDatabase();

  if (!database) {
    return {
      mode: 'file',
      database: null,
      order: null
    };
  }

  const statement = database.prepare(`
    SELECT *
    FROM audit_orders
    WHERE session_id = ?
  `);

  return {
    mode: 'sqlite',
    database,
    order: mapSqlOrderRow(statement.get(sessionId))
  };
}

async function resolveFileOrder(sessionId) {
  const orders = await readOrdersFromFile();
  const order = orders.find((entry) => entry.sessionId === sessionId) || null;

  return {
    orders,
    order: normalizeOrderRecord(order)
  };
}

export async function getOrderBySessionId(sessionId) {
  const sqlState = await resolveSqlOrder(sessionId);

  if (sqlState.mode === 'sqlite') {
    return sqlState.order;
  }

  const fileState = await resolveFileOrder(sessionId);
  return fileState.order;
}

export async function getReportBySessionId(sessionId) {
  const order = await getOrderBySessionId(sessionId);

  if (!order?.report) {
    return null;
  }

  return order;
}

export async function saveCheckoutSessionRecord({
  sessionId,
  domain = '',
  email = '',
  createdAt = '',
  checkoutStatus = '',
  paymentStatus = '',
  checkoutUrl = '',
  stripePaymentIntentId = '',
  stripeCustomerEmail = '',
  paidAt = '',
  lastEventId = ''
}) {
  const sqlState = await resolveSqlOrder(sessionId);

  if (sqlState.mode === 'sqlite') {
    const { database, order: existingOrder } = sqlState;
    const now = new Date().toISOString();
    const resolvedDomain = domain || existingOrder?.domain || '';
    const resolvedEmail = email || existingOrder?.email || '';

    if (!resolvedDomain || !resolvedEmail) {
      throw new Error('Cannot save checkout metadata without a domain and email.');
    }

    const resolvedCreatedAt = existingOrder?.createdAt || createdAt || now;
    const statement = database.prepare(`
      INSERT INTO audit_orders (
        session_id,
        domain,
        email,
        created_at,
        updated_at,
        checkout_status,
        payment_status,
        checkout_url,
        stripe_payment_intent_id,
        stripe_customer_email,
        paid_at,
        last_event_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        domain = excluded.domain,
        email = excluded.email,
        updated_at = excluded.updated_at,
        checkout_status = excluded.checkout_status,
        payment_status = excluded.payment_status,
        checkout_url = COALESCE(excluded.checkout_url, audit_orders.checkout_url),
        stripe_payment_intent_id = COALESCE(excluded.stripe_payment_intent_id, audit_orders.stripe_payment_intent_id),
        stripe_customer_email = COALESCE(excluded.stripe_customer_email, audit_orders.stripe_customer_email),
        paid_at = COALESCE(excluded.paid_at, audit_orders.paid_at),
        last_event_id = COALESCE(excluded.last_event_id, audit_orders.last_event_id)
    `);

    statement.run(
      sessionId,
      resolvedDomain,
      resolvedEmail,
      resolvedCreatedAt,
      now,
      checkoutStatus || existingOrder?.checkoutStatus || 'created',
      paymentStatus || existingOrder?.paymentStatus || 'pending',
      normalizeOptional(checkoutUrl),
      normalizeOptional(stripePaymentIntentId),
      normalizeOptional(stripeCustomerEmail),
      normalizeOptional(paidAt),
      normalizeOptional(lastEventId)
    );

    return getOrderBySessionId(sessionId);
  }

  const fileState = await resolveFileOrder(sessionId);
  const now = new Date().toISOString();
  const existingOrder = fileState.order;
  const resolvedDomain = domain || existingOrder?.domain || '';
  const resolvedEmail = email || existingOrder?.email || '';

  if (!resolvedDomain || !resolvedEmail) {
    throw new Error('Cannot save checkout metadata without a domain and email.');
  }

  const nextOrder = normalizeOrderRecord({
    ...existingOrder,
    sessionId,
    domain: resolvedDomain,
    email: resolvedEmail,
    createdAt: existingOrder?.createdAt || createdAt || now,
    updatedAt: now,
    checkoutStatus: checkoutStatus || existingOrder?.checkoutStatus || 'created',
    paymentStatus: paymentStatus || existingOrder?.paymentStatus || 'pending',
    checkoutUrl: checkoutUrl || existingOrder?.checkoutUrl || '',
    stripePaymentIntentId: stripePaymentIntentId || existingOrder?.stripePaymentIntentId || '',
    stripeCustomerEmail: stripeCustomerEmail || existingOrder?.stripeCustomerEmail || '',
    paidAt: paidAt || existingOrder?.paidAt || '',
    reportGeneratedAt: existingOrder?.reportGeneratedAt || '',
    report: existingOrder?.report || null,
    deliveryStatus: existingOrder?.deliveryStatus || 'pending',
    deliveryProvider: existingOrder?.deliveryProvider || '',
    deliveryAttempts: Number(existingOrder?.deliveryAttempts || 0),
    deliveryLastAttemptAt: existingOrder?.deliveryLastAttemptAt || '',
    deliverySentAt: existingOrder?.deliverySentAt || '',
    deliveryError: existingOrder?.deliveryError || '',
    lastEventId: lastEventId || existingOrder?.lastEventId || ''
  });

  const records = fileState.orders.filter((entry) => entry.sessionId !== sessionId);
  records.push(nextOrder);
  await writeOrdersToFile(records);
  return nextOrder;
}

export async function saveReportRecord(record) {
  const {
    sessionId,
    domain,
    email,
    createdAt = '',
    checkoutStatus = '',
    paymentStatus = '',
    checkoutUrl = '',
    stripePaymentIntentId = '',
    stripeCustomerEmail = '',
    paidAt = '',
    lastEventId = '',
    report
  } = record;

  if (!report) {
    throw new Error('A report payload is required.');
  }

  await saveCheckoutSessionRecord({
    sessionId,
    domain,
    email,
    createdAt,
    checkoutStatus,
    paymentStatus,
    checkoutUrl,
    stripePaymentIntentId,
    stripeCustomerEmail,
    paidAt,
    lastEventId
  });

  const sqlState = await resolveSqlOrder(sessionId);
  const now = new Date().toISOString();

  if (sqlState.mode === 'sqlite') {
    const statement = sqlState.database.prepare(`
      UPDATE audit_orders
      SET
        updated_at = ?,
        report_generated_at = ?,
        report_json = ?,
        payment_status = CASE
          WHEN payment_status = 'pending' THEN ?
          ELSE payment_status
        END
      WHERE session_id = ?
    `);
    statement.run(now, now, JSON.stringify(report), paymentStatus || 'paid', sessionId);

    return getOrderBySessionId(sessionId);
  }

  const fileState = await resolveFileOrder(sessionId);
  const existing = fileState.order || {};
  const nextOrder = normalizeOrderRecord({
    ...existing,
    sessionId,
    domain: domain || existing.domain,
    email: email || existing.email,
    createdAt: existing.createdAt || createdAt || now,
    updatedAt: now,
    checkoutStatus: checkoutStatus || existing.checkoutStatus || 'complete',
    paymentStatus:
      existing.paymentStatus === 'pending' ? paymentStatus || 'paid' : existing.paymentStatus || paymentStatus || 'paid',
    checkoutUrl: checkoutUrl || existing.checkoutUrl || '',
    stripePaymentIntentId: stripePaymentIntentId || existing.stripePaymentIntentId || '',
    stripeCustomerEmail: stripeCustomerEmail || existing.stripeCustomerEmail || '',
    paidAt: paidAt || existing.paidAt || '',
    reportGeneratedAt: now,
    report,
    deliveryStatus: existing.deliveryStatus || 'pending',
    deliveryProvider: existing.deliveryProvider || '',
    deliveryAttempts: Number(existing.deliveryAttempts || 0),
    deliveryLastAttemptAt: existing.deliveryLastAttemptAt || '',
    deliverySentAt: existing.deliverySentAt || '',
    deliveryError: existing.deliveryError || '',
    lastEventId: lastEventId || existing.lastEventId || ''
  });

  const records = fileState.orders.filter((entry) => entry.sessionId !== sessionId);
  records.push(nextOrder);
  await writeOrdersToFile(records);
  return nextOrder;
}

export async function saveDeliveryState({
  sessionId,
  status,
  provider = '',
  error = '',
  attemptedAt = '',
  sentAt = '',
  incrementAttempts = true
}) {
  const sqlState = await resolveSqlOrder(sessionId);

  if (sqlState.mode === 'sqlite') {
    const statement = sqlState.database.prepare(`
      UPDATE audit_orders
      SET
        updated_at = ?,
        delivery_status = ?,
        delivery_provider = COALESCE(?, delivery_provider),
        delivery_last_attempt_at = COALESCE(?, delivery_last_attempt_at),
        delivery_sent_at = COALESCE(?, delivery_sent_at),
        delivery_error = ?,
        delivery_attempts = CASE
          WHEN ? THEN delivery_attempts + 1
          ELSE delivery_attempts
        END
      WHERE session_id = ?
    `);
    const now = new Date().toISOString();
    statement.run(
      now,
      status,
      normalizeOptional(provider),
      normalizeOptional(attemptedAt),
      normalizeOptional(sentAt),
      error || '',
      incrementAttempts ? 1 : 0,
      sessionId
    );

    return getOrderBySessionId(sessionId);
  }

  const fileState = await resolveFileOrder(sessionId);
  if (!fileState.order) {
    return null;
  }

  const now = new Date().toISOString();
  const nextOrder = normalizeOrderRecord({
    ...fileState.order,
    updatedAt: now,
    deliveryStatus: status,
    deliveryProvider: provider || fileState.order.deliveryProvider || '',
    deliveryLastAttemptAt: attemptedAt || fileState.order.deliveryLastAttemptAt || '',
    deliverySentAt: sentAt || fileState.order.deliverySentAt || '',
    deliveryError: error || '',
    deliveryAttempts: incrementAttempts
      ? Number(fileState.order.deliveryAttempts || 0) + 1
      : Number(fileState.order.deliveryAttempts || 0)
  });

  const records = fileState.orders.filter((entry) => entry.sessionId !== sessionId);
  records.push(nextOrder);
  await writeOrdersToFile(records);
  return nextOrder;
}
