import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeHtmlSnapshot } from '../server/site-analyzer.js';
import { buildAuditReportFromAnalysis, buildPreviewFromAnalysis } from '../server/report-builder.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixturesDir = path.resolve(__dirname, '../fixtures');

const fixtures = [
  {
    key: 'strong',
    domain: 'harborgrill.com',
    file: 'strong-homepage.html'
  },
  {
    key: 'weak',
    domain: 'angelos-local.com',
    file: 'weak-homepage.html'
  },
  {
    key: 'js-shell',
    domain: 'brewlanecafe.com',
    file: 'js-shell-homepage.html'
  }
];

function line(text = '') {
  console.log(text);
}

for (const fixture of fixtures) {
  const html = await readFile(path.join(fixturesDir, fixture.file), 'utf8');
  const analysis = analyzeHtmlSnapshot({
    domain: fixture.domain,
    html
  });
  const preview = buildPreviewFromAnalysis(analysis);
  const report = buildAuditReportFromAnalysis(analysis);

  line(`=== ${fixture.key.toUpperCase()} (${fixture.domain}) ===`);
  line(`Score: ${report.score}/100`);
  line(`Scan: ${report.scanSummary}`);
  line(`Preview 1: ${preview.findings[0].title}`);
  line(`Preview 2: ${preview.findings[1].title}`);
  line(`Top Fixes:`);
  for (const fix of report.fixes.slice(0, 3)) {
    line(`- ${fix.title}`);
  }
  line(`CTA Suggestion: ${report.copy.cta}`);
  line();
}
