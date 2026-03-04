import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDirectory = path.resolve(__dirname, '../data');
const databaseFile = path.join(dataDirectory, 'platecheck.db');
const legacyPreviewFile = path.join(dataDirectory, 'preview-requests.json');
const legacyReportFile = path.join(dataDirectory, 'audit-reports.json');

let databasePromise;
let sqliteSupportPromise;

async function loadDatabaseSync() {
  if (!sqliteSupportPromise) {
    sqliteSupportPromise = import('node:sqlite')
      .then((module) => module.DatabaseSync)
      .catch(() => null);
  }

  return sqliteSupportPromise;
}

async function readLegacyArray(filePath) {
  try {
    const content = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  }
}

async function migrateLegacyPreviewRequests(database) {
  const rows = await readLegacyArray(legacyPreviewFile);
  if (!rows.length) {
    return;
  }

  const statement = database.prepare(`
    INSERT OR IGNORE INTO preview_requests (
      id,
      domain,
      email,
      source,
      created_at
    ) VALUES (?, ?, ?, ?, ?)
  `);

  for (const row of rows) {
    if (!row?.id || !row?.domain || !row?.email || !row?.createdAt) {
      continue;
    }

    statement.run(
      String(row.id),
      String(row.domain),
      String(row.email),
      row.source ? String(row.source) : 'landing-page',
      String(row.createdAt)
    );
  }
}

async function migrateLegacyReports(database) {
  const rows = await readLegacyArray(legacyReportFile);
  if (!rows.length) {
    return;
  }

  const statement = database.prepare(`
    INSERT OR IGNORE INTO audit_orders (
      session_id,
      domain,
      email,
      created_at,
      updated_at,
      checkout_status,
      payment_status,
      paid_at,
      report_generated_at,
      report_json,
      delivery_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const row of rows) {
    if (!row?.sessionId || !row?.domain || !row?.email || !row?.createdAt || !row?.report) {
      continue;
    }

    const createdAt = String(row.createdAt);
    statement.run(
      String(row.sessionId),
      String(row.domain),
      String(row.email),
      createdAt,
      createdAt,
      'complete',
      'paid',
      createdAt,
      createdAt,
      JSON.stringify(row.report),
      'not_sent'
    );
  }
}

async function initializeDatabase() {
  await mkdir(dataDirectory, { recursive: true });
  const DatabaseSync = await loadDatabaseSync();

  if (!DatabaseSync) {
    return null;
  }

  const database = new DatabaseSync(databaseFile);
  database.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS preview_requests (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      email TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_preview_requests_created_at
    ON preview_requests(created_at DESC);

    CREATE TABLE IF NOT EXISTS audit_orders (
      session_id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      checkout_status TEXT NOT NULL DEFAULT 'created',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      checkout_url TEXT,
      stripe_payment_intent_id TEXT,
      stripe_customer_email TEXT,
      paid_at TEXT,
      report_generated_at TEXT,
      report_json TEXT,
      delivery_status TEXT NOT NULL DEFAULT 'pending',
      delivery_provider TEXT,
      delivery_attempts INTEGER NOT NULL DEFAULT 0,
      delivery_last_attempt_at TEXT,
      delivery_sent_at TEXT,
      delivery_error TEXT,
      last_event_id TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_audit_orders_created_at
    ON audit_orders(created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_audit_orders_payment_status
    ON audit_orders(payment_status);

    CREATE INDEX IF NOT EXISTS idx_audit_orders_delivery_status
    ON audit_orders(delivery_status);
  `);

  await migrateLegacyPreviewRequests(database);
  await migrateLegacyReports(database);

  return database;
}

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = initializeDatabase();
  }

  return databasePromise;
}

export async function supportsSqliteStorage() {
  const database = await getDatabase();
  return Boolean(database);
}

export function getDatabaseFile() {
  return databaseFile;
}
