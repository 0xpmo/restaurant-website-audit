import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDatabase, getDatabaseFile } from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDirectory = path.resolve(__dirname, '../data');
const dataFile = path.join(dataDirectory, 'preview-requests.json');

export function normalizeDomain(input) {
  return input.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
}

export function validateEmail(input) {
  const trimmed = input.trim();
  return trimmed.includes('@') && trimmed.length >= 5;
}

async function readRequestsFromFile() {
  try {
    const content = await readFile(dataFile, 'utf8');
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  }
}

async function writeRequestsToFile(records) {
  await mkdir(dataDirectory, { recursive: true });
  await writeFile(dataFile, JSON.stringify(records, null, 2));
}

export async function listPreviewRequests(limit = 100) {
  const database = await getDatabase();

  if (!database) {
    const existingRequests = await readRequestsFromFile();

    return existingRequests
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, Math.max(1, limit));
  }

  const statement = database.prepare(`
    SELECT id, domain, email, source, created_at
    FROM preview_requests
    ORDER BY created_at DESC
    LIMIT ?
  `);

  return statement.all(Math.max(1, limit)).map((row) => ({
    id: row.id,
    domain: row.domain,
    email: row.email,
    source: row.source,
    createdAt: row.created_at
  }));
}

export async function savePreviewRequest({ domain, email, source = 'landing-page' }) {
  const normalizedDomain = normalizeDomain(domain);
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedDomain.includes('.') || normalizedDomain.length < 4) {
    const error = new Error('Enter a valid website domain.');
    error.statusCode = 400;
    throw error;
  }

  if (!validateEmail(normalizedEmail)) {
    const error = new Error('Enter a valid email address.');
    error.statusCode = 400;
    throw error;
  }

  const record = {
    id: randomUUID(),
    domain: normalizedDomain,
    email: normalizedEmail,
    source,
    createdAt: new Date().toISOString()
  };

  const database = await getDatabase();

  if (!database) {
    const existingRequests = await readRequestsFromFile();
    existingRequests.push(record);
    await writeRequestsToFile(existingRequests);
    return record;
  }

  const statement = database.prepare(`
      INSERT INTO preview_requests (
        id,
        domain,
        email,
        source,
        created_at
      ) VALUES (?, ?, ?, ?, ?)
    `);
  statement.run(record.id, record.domain, record.email, record.source, record.createdAt);

  return record;
}

export function getPreviewRequestsFile() {
  return getDatabaseFile();
}
