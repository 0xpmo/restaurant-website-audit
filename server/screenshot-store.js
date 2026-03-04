import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const screenshotsDirectory = path.resolve(__dirname, '../data/screenshots');

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export async function savePageScreenshot({ domain, label, url, buffer }) {
  await mkdir(screenshotsDirectory, { recursive: true });

  const hash = createHash('sha1').update(`${domain}:${label}:${url}`).digest('hex').slice(0, 12);
  const filename = `${slugify(domain)}-${slugify(label)}-${hash}.png`;
  const filePath = path.join(screenshotsDirectory, filename);

  await writeFile(filePath, buffer);

  return {
    filePath,
    publicPath: `/generated-assets/screenshots/${filename}`
  };
}

export function getScreenshotsDirectory() {
  return screenshotsDirectory;
}
