import { access } from 'node:fs/promises';
import { normalizeDomain } from './preview-store.js';
import { savePageScreenshot } from './screenshot-store.js';

const CTA_TERMS = ['order', 'reserve', 'reservation', 'book', 'call', 'menu', 'delivery', 'pickup'];
const ORDER_TERMS = ['order', 'delivery', 'pickup'];
const RESERVATION_TERMS = ['reserve', 'reservation', 'book table', 'book now'];
const MENU_TERMS = ['menu', 'food', 'drink'];
const TRUST_TERMS = ['review', 'reviews', 'rated', 'award', 'featured', 'testimonial', 'since'];
const LOCATION_TERMS = ['location', 'locations', 'find a location', 'find location', 'restaurant', 'contact'];
const ADDRESS_REGEX =
  /\b\d{1,5}\s+[a-z0-9.' -]+\s(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|way)\b/i;
const PHONE_REGEX = /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}/;
const HOURS_REGEX =
  /\bhours\b|\bopen\b|\bmon(?:day)?\b|\btue(?:s|sday)?\b|\bwed(?:nesday)?\b|\bthu(?:r|rs|rsday)?\b|\bfri(?:day)?\b|\bsat(?:urday)?\b|\bsun(?:day)?\b/i;
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function summarizeError(error, maxLength = 220) {
  const message = error instanceof Error ? error.message : String(error || 'Unknown error');
  const firstLine = message.split('\n')[0].replace(/\s+/g, ' ').trim();

  if (!firstLine) {
    return 'Unknown error';
  }

  return firstLine.length <= maxLength ? firstLine : `${firstLine.slice(0, maxLength - 1).trim()}...`;
}

function decodeHtmlEntities(value) {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function stripTags(value) {
  return decodeHtmlEntities(value)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? stripTags(match[1]) : '';
}

function extractMetaDescription(html) {
  const match = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i);
  return match ? decodeHtmlEntities(match[1].trim()) : '';
}

function countMatches(value, pattern) {
  return value.match(pattern)?.length || 0;
}

function toAbsoluteUrl(href, baseUrl) {
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return null;
  }

  try {
    return new URL(href, baseUrl).toString();
  } catch (_error) {
    return null;
  }
}

function extractAnchors(html, baseUrl) {
  const matches = html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi);
  const baseHost = new URL(baseUrl).hostname;

  return Array.from(matches)
    .map((match) => {
      const resolvedUrl = toAbsoluteUrl(match[1], baseUrl);

      if (!resolvedUrl) {
        return null;
      }

      const text = stripTags(match[2]);
      const textLower = text.toLowerCase();
      const urlObject = new URL(resolvedUrl);

      return {
        url: resolvedUrl,
        path: `${urlObject.pathname}${urlObject.search}`.toLowerCase(),
        text,
        textLower,
        sameHost: urlObject.hostname === baseHost
      };
    })
    .filter(Boolean);
}

function wordCount(value) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function clipText(value, maxLength = 180) {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  return trimmed.length <= maxLength ? trimmed : `${trimmed.slice(0, maxLength - 1).trim()}...`;
}

function hasAnyTerm(value, terms) {
  return terms.some((term) => value.includes(term));
}

function buildPageSignals(html, url, label, transport) {
  const text = stripTags(html);
  const lowerText = text.toLowerCase();
  const firstScreenText = lowerText.slice(0, 700);
  const anchors = extractAnchors(html, url);
  const ctaAnchorCount = anchors.filter(
    (anchor) => hasAnyTerm(anchor.textLower, CTA_TERMS) || hasAnyTerm(anchor.path, CTA_TERMS)
  ).length;
  const ctaLabels = anchors
    .filter((anchor) => hasAnyTerm(anchor.textLower, CTA_TERMS) || hasAnyTerm(anchor.path, CTA_TERMS))
    .map((anchor) => anchor.text.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .filter((labelText, index, allLabels) => allLabels.indexOf(labelText) === index)
    .slice(0, 4);

  const hasMenuLink = anchors.some(
    (anchor) => hasAnyTerm(anchor.textLower, MENU_TERMS) || hasAnyTerm(anchor.path, ['/menu', 'menu'])
  );
  const hasOrderLink = anchors.some(
    (anchor) => hasAnyTerm(anchor.textLower, ORDER_TERMS) || hasAnyTerm(anchor.path, ORDER_TERMS)
  );
  const hasReservationLink = anchors.some(
    (anchor) => hasAnyTerm(anchor.textLower, RESERVATION_TERMS) || hasAnyTerm(anchor.path, ['reserve', 'reservation'])
  );
  const hasLocationLink = anchors.some(
    (anchor) => hasAnyTerm(anchor.textLower, LOCATION_TERMS) || hasAnyTerm(anchor.path, LOCATION_TERMS)
  );

  return {
    label,
    url,
    transport,
    title: extractTitle(html),
    metaDescription: extractMetaDescription(html),
    excerpt: clipText(text, 180),
    text,
    wordCount: wordCount(text),
    headingCount: countMatches(html, /<h[1-3]\b/gi),
    imageCount: countMatches(html, /<img\b/gi),
    buttonCount: countMatches(html, /<button\b/gi),
    hasViewport: /<meta[^>]+name=["']viewport["']/i.test(html),
    hasPrimaryCta:
      hasAnyTerm(firstScreenText, CTA_TERMS) ||
      ctaAnchorCount > 0 ||
      /<button[\s\S]{0,120}>(?:[\s\S]{0,80})(order|reserve|book|call|menu)/i.test(html),
    hasMenuLink,
    hasOrderLink,
    hasReservationLink,
    hasLocationLink,
    hasPhone: PHONE_REGEX.test(text),
    hasHours: HOURS_REGEX.test(text),
    hasAddress: ADDRESS_REGEX.test(text),
    hasTrust:
      hasAnyTerm(lowerText, TRUST_TERMS) ||
      /\b4\.[0-9]\b/.test(lowerText) ||
      /★★★★★|⭐/.test(text),
    ctaLabels,
    screenshotUrl: null,
    screenshotNote: transport === 'browser' ? 'Visual capture unavailable for this page.' : 'Visual capture requires browser rendering.',
    anchors
  };
}

function scoreAnchor(anchor) {
  if (!anchor.sameHost) {
    return -1;
  }

  let score = 0;
  const combined = `${anchor.textLower} ${anchor.path}`;

  if (combined.includes('menu')) {
    score += 6;
  }
  if (combined.includes('order')) {
    score += 5;
  }
  if (combined.includes('reserve') || combined.includes('reservation') || combined.includes('book')) {
    score += 5;
  }
  if (combined.includes('contact') || combined.includes('location') || combined.includes('hours')) {
    score += 4;
  }
  if (combined.includes('about')) {
    score += 2;
  }
  if (anchor.path === '/' || anchor.path === '') {
    score -= 5;
  }
  if (/\.(jpg|jpeg|png|gif|svg|pdf)$/i.test(anchor.path)) {
    score -= 10;
  }

  return score;
}

function dedupeTargets(anchors) {
  const seen = new Set();
  const selected = [];

  for (const anchor of anchors) {
    if (selected.length >= 2) {
      break;
    }

    const key = anchor.url.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    selected.push(anchor);
  }

  return selected;
}

async function fetchHtml(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      headers: {
        'user-agent': BROWSER_USER_AGENT,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'en-US,en;q=0.9',
        'upgrade-insecure-requests': '1'
      },
      redirect: 'follow',
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      throw new Error(`Unsupported content type: ${contentType}`);
    }

    return {
      html: await response.text(),
      finalUrl: response.url,
      transport: 'fetch'
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function createBrowserSession() {
  const executablePath = await findBrowserExecutable();

  if (!executablePath) {
    return {
      browser: null,
      context: null,
      mode: 'fetch',
      note:
        'Browser rendering unavailable: no supported Chrome/Chromium executable was found. Install Chrome/Chromium or set PLAYWRIGHT_EXECUTABLE_PATH.'
    };
  }

  try {
    const { chromium } = await import('playwright-core');
    const browser = await chromium.launch({
      headless: true,
      executablePath,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled'
      ]
    });
    const context = await browser.newContext({
      viewport: {
        width: 1440,
        height: 1200
      },
      userAgent: BROWSER_USER_AGENT,
      locale: 'en-US',
      ignoreHTTPSErrors: true
    });

    return {
      browser,
      context,
      mode: 'browser',
      note: `Browser rendering enabled via ${executablePath}.`
    };
  } catch (error) {
    return {
      browser: null,
      context: null,
      mode: 'fetch',
      note: `Browser rendering unavailable: ${summarizeError(error)}.`
    };
  }
}

async function findBrowserExecutable() {
  const configuredPath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;

  if (configuredPath) {
    return configuredPath;
  }

  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium'
  ];

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch (_error) {
      continue;
    }
  }

  return '';
}

async function captureScreenshot(page) {
  try {
    return {
      screenshotBuffer: await page.screenshot({
        fullPage: true,
        type: 'png'
      }),
      screenshotNote: 'Browser screenshot captured.'
    };
  } catch (_error) {
    try {
      return {
        screenshotBuffer: await page.screenshot({
          fullPage: false,
          type: 'png'
        }),
        screenshotNote: 'Full-page screenshot failed, so a viewport capture was saved instead.'
      };
    } catch (error) {
      return {
        screenshotBuffer: null,
        screenshotNote: `Browser rendering succeeded, but screenshot capture failed: ${
          error instanceof Error ? error.message : 'Unknown screenshot error'
        }.`
      };
    }
  }
}

async function renderHtml(url, browserContext) {
  const page = await browserContext.newPage();

  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get() {
          return undefined;
        }
      });
    });
    await page.setExtraHTTPHeaders({
      'accept-language': 'en-US,en;q=0.9',
      'upgrade-insecure-requests': '1'
    });
    await page.goto(url, {
      waitUntil: 'commit',
      timeout: 25000
    });
    await page.waitForLoadState('domcontentloaded', { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(1200);
    await page.waitForLoadState('networkidle', { timeout: 2500 }).catch(() => {});
    const screenshot = await captureScreenshot(page);

    return {
      html: await page.content(),
      finalUrl: page.url(),
      transport: 'browser',
      screenshotBuffer: screenshot.screenshotBuffer,
      screenshotNote: screenshot.screenshotNote
    };
  } finally {
    await page.close();
  }
}

async function loadPage(url, browserContext) {
  if (browserContext) {
    try {
      return await renderHtml(url, browserContext);
    } catch (error) {
      const fallback = await fetchHtml(url);
      return {
        ...fallback,
        browserFallbackReason: summarizeError(error)
      };
    }
  }

  return fetchHtml(url);
}

async function buildPageRecord(fetchResult, label, domain) {
  const page = buildPageSignals(fetchResult.html, fetchResult.finalUrl, label, fetchResult.transport);

  if (fetchResult.screenshotBuffer?.length) {
    try {
      const screenshot = await savePageScreenshot({
        domain,
        label,
        url: fetchResult.finalUrl,
        buffer: fetchResult.screenshotBuffer
      });
      page.screenshotUrl = screenshot.publicPath;
      page.screenshotNote = fetchResult.screenshotNote || 'Browser screenshot captured.';
    } catch (_error) {
      page.screenshotNote = 'Browser rendering succeeded, but screenshot capture could not be saved.';
    }
  } else if (fetchResult.transport === 'browser' && fetchResult.screenshotNote) {
    page.screenshotNote = fetchResult.screenshotNote;
  } else if (fetchResult.browserFallbackReason) {
    page.screenshotNote = fetchResult.browserFallbackReason.includes('Timeout')
      ? 'Browser rendering was attempted but timed out, so HTML fallback was used.'
      : 'Browser rendering was attempted but failed, so HTML fallback was used.';
  }

  return page;
}

async function fetchHomepage(domain, browser) {
  const normalizedDomain = normalizeDomain(domain);
  const candidates = [`https://${normalizedDomain}`];

  if (!normalizedDomain.startsWith('www.')) {
    candidates.push(`https://www.${normalizedDomain}`);
  }

  candidates.push(`http://${normalizedDomain}`);

  if (!normalizedDomain.startsWith('www.')) {
    candidates.push(`http://www.${normalizedDomain}`);
  }

  const failures = [];

  for (const candidate of candidates) {
    try {
      return await loadPage(candidate, browser);
    } catch (error) {
      failures.push(`${candidate}: ${summarizeError(error)}`);
      continue;
    }
  }

  throw new Error(`Could not fetch the homepage over http or https. ${failures.join(' | ')}`.trim());
}

async function fetchExtraPages(homepageSignals, browser) {
  const rankedAnchors = homepageSignals.anchors
    .map((anchor) => ({
      ...anchor,
      score: scoreAnchor(anchor)
    }))
    .filter((anchor) => anchor.score > 0)
    .sort((left, right) => right.score - left.score);

  const targets = dedupeTargets(rankedAnchors);
  const pages = [];

  for (const target of targets) {
    try {
      const { html, finalUrl, transport, screenshotBuffer, screenshotNote } = await loadPage(target.url, browser);
      const label = target.path.includes('menu')
        ? 'menu'
        : target.path.includes('reserve') || target.path.includes('book')
          ? 'reservations'
          : target.path.includes('order')
            ? 'order'
            : target.path.includes('contact') || target.path.includes('location')
              ? 'contact'
              : 'secondary';
      pages.push(
        await buildPageRecord(
          {
            html,
            finalUrl,
            transport,
            screenshotBuffer,
            screenshotNote
          },
          label,
          homepageSignals.domain || new URL(homepageSignals.url).hostname
        )
      );
    } catch (_error) {
      continue;
    }
  }

  return pages;
}

function summarizeSite(pages) {
  if (!pages.length) {
    return {
      pageCount: 0,
      hasPrimaryCta: false,
      hasMenuAccess: false,
      hasOrderAction: false,
      hasReservationAction: false,
      hasLocationAccess: false,
      hasPhone: false,
      hasHours: false,
      hasAddress: false,
      hasTrust: false,
      hasViewport: false,
      usedBrowserRendering: false,
      averageWordCount: 0
    };
  }

  return {
    pageCount: pages.length,
    hasPrimaryCta: pages.some((page) => page.hasPrimaryCta),
    hasMenuAccess: pages.some((page) => page.hasMenuLink),
    hasOrderAction: pages.some((page) => page.hasOrderLink),
    hasReservationAction: pages.some((page) => page.hasReservationLink),
    hasLocationAccess: pages.some((page) => page.hasLocationLink),
    hasPhone: pages.some((page) => page.hasPhone),
    hasHours: pages.some((page) => page.hasHours),
    hasAddress: pages.some((page) => page.hasAddress),
    hasTrust: pages.some((page) => page.hasTrust),
    hasViewport: pages.some((page) => page.hasViewport),
    usedBrowserRendering: pages.some((page) => page.transport === 'browser'),
    averageWordCount: Math.round(
      pages.reduce((sum, page) => sum + page.wordCount, 0) / Math.max(pages.length, 1)
    )
  };
}

export async function analyzeWebsite(domain) {
  const normalizedDomain = normalizeDomain(domain);
  const browserSession = await createBrowserSession();

  try {
    const homepageFetch = await fetchHomepage(normalizedDomain, browserSession.context);
    const homepage = await buildPageRecord(homepageFetch, 'homepage', normalizedDomain);
    homepage.domain = normalizedDomain;
    const extraPages = await fetchExtraPages(homepage, browserSession.context);
    const pages = [homepage, ...extraPages];
    const summary = summarizeSite(pages);

    return {
      domain: normalizedDomain,
      pages,
      summary,
      fetchSucceeded: true,
      fetchError: null,
      renderMode: summary.usedBrowserRendering ? 'browser' : 'fetch',
      renderNote: browserSession.note
    };
  } catch (error) {
    return {
      domain: normalizedDomain,
      pages: [],
      summary: summarizeSite([]),
      fetchSucceeded: false,
      fetchError: error instanceof Error ? error.message : 'Unknown fetch error',
      renderMode: browserSession.mode,
      renderNote: browserSession.note
    };
  } finally {
    if (browserSession.context) {
      await browserSession.context.close();
    }

    if (browserSession.browser) {
      await browserSession.browser.close();
    }
  }
}

export function analyzeHtmlSnapshot({ domain, html, url = `https://${normalizeDomain(domain)}`, label = 'homepage' }) {
  const page = buildPageSignals(html, url, label, 'snapshot');

  return {
    domain: normalizeDomain(domain),
    pages: [page],
    summary: summarizeSite([page]),
    fetchSucceeded: true,
    fetchError: null,
    renderMode: 'snapshot',
    renderNote: 'Using a local HTML snapshot.'
  };
}
