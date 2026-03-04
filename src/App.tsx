import { FormEvent, startTransition, useEffect, useState } from 'react';

type Finding = {
  title: string;
  reason: string;
  fix: string;
  evidence?: string[];
};

type ScanMeta = {
  mode: 'browser' | 'fetch' | 'snapshot';
  pagesScanned: number;
  labels: string[];
  evidenceCount: number;
  screenshotSupport: 'available' | 'partial' | 'unavailable';
};

type PreviewResult = {
  normalizedDomain: string;
  score?: number;
  grade?: string;
  scoreLabel?: string;
  urgency?: 'low' | 'medium' | 'high';
  upgradeTeaser?: string;
  scanMeta?: ScanMeta;
  findings: [Finding, Finding];
  scanSummary?: string;
};

type AuditFix = {
  title: string;
  impact: string;
  action: string;
  evidence?: string[];
};

type ReviewedPage = {
  label: string;
  url: string;
  title: string;
  excerpt: string;
  ctaLabels: string[];
  screenshotUrl?: string;
  screenshotNote?: string;
  detectedSignals: string[];
};

type AuditReport = {
  domain: string;
  businessName: string;
  score: number;
  summary: string;
  fixes: AuditFix[];
  mobileNotes: string[];
  copy: {
    headline: string;
    subheading: string;
    cta: string;
  };
  structure: string[];
  pagesReviewed?: ReviewedPage[];
  scanSummary?: string;
};

type LeadRecord = {
  id: string;
  domain: string;
  email: string;
  source: string;
  createdAt: string;
};

type AdminPayload = {
  error?: string;
  records?: LeadRecord[];
};

type CheckoutPayload = {
  error?: string;
  url?: string;
};

type ReportPayload = {
  error?: string;
  report?: AuditReport;
};

const fullAuditItems = [
  'Top 5 fixes ranked by what moves orders fastest',
  'Exact homepage and menu improvements',
  'Copy suggestions you can paste today',
  'Mobile quick wins owners usually miss',
  'A 7-day action plan in plain language'
];

const launchPlan = [
  'Enter your website',
  'Get 2 quick wins for free',
  'Unlock the full fix-it plan for $29'
];

const trustProofItems = [
  'Takes about 60 seconds',
  'No tech skills needed',
  'One-time purchase, no subscription'
];

const outcomeItems = [
  'Turn more visitors into online orders',
  'Make your menu and order button easier to find',
  'Give first-time customers confidence to choose you'
];

function normalizeDomain(input: string): string {
  const trimmed = input.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  return trimmed.toLowerCase();
}

function formatTimestamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

function simplifyEvidenceLine(line: string): string {
  const lower = line.toLowerCase();

  if (lower.includes('scan error: could not fetch')) {
    return 'This site is partially blocking automated scans, so we used backup signals.';
  }

  if (lower.includes('browser rendering unavailable')) {
    return 'We used backup scan mode for this site.';
  }

  if (line.startsWith('Homepage title:')) {
    return line.replace('Homepage title:', 'Page title:');
  }

  return line;
}

function AdminView() {
  const [records, setRecords] = useState<LeadRecord[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  async function loadRecords() {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/preview-requests');
      const payload = (await response.json()) as AdminPayload;

      if (!response.ok) {
        setError(payload.error || 'Could not load preview requests.');
        setIsLoading(false);
        return;
      }

      startTransition(() => {
        setRecords(payload.records || []);
        setIsLoading(false);
      });
    } catch (_error) {
      setError('The admin feed is unavailable right now.');
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadRecords();
  }, []);

  return (
    <div className="page-shell admin-shell">
      <header className="hero">
        <div className="top-bar">
          <div className="brand-lockup">
            <span className="brand-mark">PC</span>
            <div>
              <p className="eyebrow">PlateCheck</p>
              <p className="micro-copy">Internal lead feed</p>
            </div>
          </div>
          <a className="ghost-link" href="/">
            Back to site
          </a>
        </div>

        <section className="hero-copy admin-hero">
          <p className="eyebrow">Admin mode</p>
          <h1>Preview requests</h1>
          <p className="hero-text">
            This page shows the latest leads captured from the free 2-fix preview form.
          </p>
          <button className="ghost-button" onClick={() => void loadRecords()} type="button">
            {isLoading ? 'Refreshing...' : 'Refresh leads'}
          </button>
          {error ? <p className="form-error">{error}</p> : null}
        </section>
      </header>

      <main>
        <section className="section">
          <div className="admin-card">
            <div className="card-header">
              <span className="eyebrow">Latest {records.length}</span>
              <span className="status-chip">Lead queue</span>
            </div>

            <div className="lead-list">
              {records.length === 0 && !isLoading ? (
                <p className="muted-copy">No leads saved yet.</p>
              ) : null}

              {records.map((record) => (
                <article className="lead-row" key={record.id}>
                  <div>
                    <p className="lead-domain">{record.domain}</p>
                    <p className="lead-email">{record.email}</p>
                  </div>
                  <div className="lead-meta">
                    <span>{record.source}</span>
                    <span>{formatTimestamp(record.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function ReportView({ demoDomain, sessionId }: { demoDomain?: string; sessionId?: string }) {
  const [report, setReport] = useState<AuditReport | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadReport() {
      setIsLoading(true);
      setError('');

      const params = new URLSearchParams();

      if (sessionId) {
        params.set('session_id', sessionId);
      } else if (demoDomain) {
        params.set('domain', demoDomain);
      }

      if (![...params.keys()].length) {
        setError('No report identifier was provided.');
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(`/api/report?${params.toString()}`);
        const payload = (await response.json()) as ReportPayload;

        if (!response.ok || !payload.report) {
          setError(payload.error || 'Could not load the report.');
          setIsLoading(false);
          return;
        }

        startTransition(() => {
          setReport(payload.report || null);
          setIsLoading(false);
        });
      } catch (_error) {
        setError('The report service is unavailable right now.');
        setIsLoading(false);
      }
    }

    void loadReport();
  }, [demoDomain, sessionId]);

  if (isLoading) {
    return (
      <div className="page-shell">
        <section className="hero">
          <div className="hero-copy report-hero">
            <p className="eyebrow">Loading report</p>
            <h1>Preparing the audit</h1>
            <p className="hero-text">We are loading the full audit report now.</p>
          </div>
        </section>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="page-shell">
        <section className="hero">
          <div className="hero-copy report-hero">
            <p className="eyebrow">Report unavailable</p>
            <h1>We could not load this audit</h1>
            <p className="hero-text">{error || 'The report could not be loaded.'}</p>
            <a className="ghost-link" href="/">
              Back to site
            </a>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <header className="hero">
        <div className="top-bar">
          <div className="brand-lockup">
            <span className="brand-mark">PC</span>
            <div>
              <p className="eyebrow">PlateCheck</p>
              <p className="micro-copy">Full audit report</p>
            </div>
          </div>
          <a className="ghost-link" href="/">
            Back to site
          </a>
        </div>

        <section className="hero-copy report-hero">
          <p className="eyebrow">{sessionId ? 'Payment complete' : 'Demo report'}</p>
          <h1>{report.businessName} audit</h1>
          <p className="hero-text">{report.summary}</p>
          <div className="score-pill">
            <span>Conversion score</span>
            <strong>{report.score}/100</strong>
          </div>
          <p className="preview-domain">Audited domain: {report.domain}</p>
          {report.scanSummary ? <p className="preview-domain">{report.scanSummary}</p> : null}
        </section>
      </header>

      <main>
        <section className="section">
          <div className="section-heading">
            <p className="eyebrow">Top 5 fixes</p>
            <h2>Prioritized changes to improve orders, calls, and reservations</h2>
          </div>

          <div className="report-grid">
            {report.fixes.map((fix, index) => (
              <article className="content-panel report-card" key={`${fix.title}-${index}`}>
                <p className="finding-index">0{index + 1}</p>
                <h3>{fix.title}</h3>
                <p>{fix.impact}</p>
                {fix.evidence?.length ? (
                  <ul className="evidence-list">
                    {fix.evidence.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : null}
                <p className="fix-line">Recommended action: {fix.action}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="two-column-grid">
            <div className="content-panel">
              <p className="panel-label">Mobile notes</p>
              <ul className="feature-list">
                {report.mobileNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>

            <div className="content-panel warm-panel">
              <p className="panel-label">Suggested copy</p>
              <div className="copy-stack">
                <p>
                  <strong>Headline:</strong> {report.copy.headline}
                </p>
                <p>
                  <strong>Subheading:</strong> {report.copy.subheading}
                </p>
                <p>
                  <strong>Primary CTA:</strong> {report.copy.cta}
                </p>
              </div>
            </div>
          </div>
        </section>

        {report.pagesReviewed?.length ? (
          <section className="section">
            <div className="section-heading">
              <p className="eyebrow">Pages reviewed</p>
              <h2>What the scan actually looked at</h2>
            </div>

            <div className="report-grid">
              {report.pagesReviewed.map((page) => (
                <article className="content-panel report-card" key={`${page.label}-${page.url}`}>
                  <p className="panel-label">{page.label}</p>
                  <h3>{page.title}</h3>
                  <p className="preview-domain">{page.url}</p>
                  {page.screenshotUrl ? (
                    <img
                      alt={`${page.label} screenshot`}
                      className="page-shot"
                      loading="lazy"
                      src={page.screenshotUrl}
                    />
                  ) : null}
                  {!page.screenshotUrl && page.screenshotNote ? (
                    <p className="preview-domain">{page.screenshotNote}</p>
                  ) : null}
                  {page.excerpt ? <p>{page.excerpt}</p> : null}
                  {page.detectedSignals.length ? (
                    <ul className="evidence-list">
                      {page.detectedSignals.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  ) : null}
                  {page.ctaLabels.length ? (
                    <p className="fix-line">Detected actions: {page.ctaLabels.join(', ')}</p>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="section">
          <div className="content-panel report-structure">
            <p className="panel-label">Recommended homepage structure</p>
            <ol className="report-list">
              {report.structure.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function App() {
  const [domain, setDomain] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);

  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isAdminMode = searchParams?.get('admin') === '1';
  const isReportMode = searchParams?.get('view') === 'report';
  const reportSessionId = searchParams?.get('session_id') || '';
  const reportDomain = searchParams?.get('domain') || '';

  useEffect(() => {
    if (isAdminMode || isReportMode || typeof window === 'undefined') {
      return;
    }

    const status = new URLSearchParams(window.location.search).get('checkout');

    if (status === 'cancel') {
      setCheckoutMessage('Checkout was canceled. The lead is still saved if you want to follow up.');
    }
  }, [isAdminMode, isReportMode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedDomain = normalizeDomain(domain);
    const normalizedEmail = email.trim();

    if (!normalizedDomain.includes('.') || normalizedDomain.length < 4) {
      setError('Enter a valid website domain to generate the preview.');
      return;
    }

    if (!normalizedEmail.includes('@') || normalizedEmail.length < 5) {
      setError('Enter a valid email so we can send the full audit.');
      return;
    }

    setError('');
    setStatusMessage('');
    setCheckoutMessage('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/preview-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          domain: normalizedDomain,
          email: normalizedEmail
        })
      });

      const payload = (await response.json()) as { error?: string; preview?: PreviewResult };

      if (!response.ok) {
        setError(payload.error || 'Could not save your preview request.');
        setIsLoading(false);
        return;
      }

      startTransition(() => {
        setPreview(payload.preview || null);
        const pagesScanned = payload.preview?.scanMeta?.pagesScanned || 1;
        setStatusMessage(`Preview ready. We reviewed ${pagesScanned} page${pagesScanned === 1 ? '' : 's'}.`);
        setIsLoading(false);
      });
    } catch (_error) {
      setError('The preview service is unavailable right now. Try again in a moment.');
      setIsLoading(false);
    }
  }

  async function handleCheckout() {
    const normalizedDomain = normalizeDomain(domain);
    const normalizedEmail = email.trim();

    if (!preview) {
      setCheckoutMessage('Run the free preview first so the lead and domain are captured.');
      return;
    }

    if (!normalizedDomain.includes('.') || normalizedDomain.length < 4) {
      setCheckoutMessage('Enter a valid website domain before checkout.');
      return;
    }

    if (!normalizedEmail.includes('@') || normalizedEmail.length < 5) {
      setCheckoutMessage('Enter a valid email address before checkout.');
      return;
    }

    setCheckoutMessage('');
    setIsCheckingOut(true);

    try {
      const response = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          domain: normalizedDomain,
          email: normalizedEmail
        })
      });

      const payload = (await response.json()) as CheckoutPayload;

      if (!response.ok || !payload.url) {
        setCheckoutMessage(payload.error || 'Could not start checkout.');
        setIsCheckingOut(false);
        return;
      }

      window.location.assign(payload.url);
    } catch (_error) {
      setCheckoutMessage('Checkout is unavailable right now. Try again in a moment.');
      setIsCheckingOut(false);
    }
  }

  if (isAdminMode) {
    return <AdminView />;
  }

  if (isReportMode) {
    return <ReportView demoDomain={reportDomain} sessionId={reportSessionId} />;
  }

  return (
    <div className="page-shell landing-shell">
      <header className="hero landing-hero">
        <div className="top-bar landing-top-bar">
          <a className="brand-lockup brand-link" href="/">
            <img alt="PlateCheck" className="brand-icon" height={46} src="/brand-mark.svg" width={46} />
            <div>
              <p className="eyebrow">PlateCheck</p>
              <p className="micro-copy">Restaurant Website Conversion Audits</p>
            </div>
          </a>
          <a className="ghost-link" href="#pricing">
            Full Audit
          </a>
        </div>

        <section className="hero-copy landing-copy single-hero">
          <div className="hero-intro">
            <div>
              <p className="eyebrow">Free 2-fix preview</p>
              <h1>Get more online orders from the website you already have.</h1>
              <p className="hero-text">
                Enter your site. We show two quick fixes in plain English, then you decide if you
                want the full audit.
              </p>

              <ul className="trust-list">
                {trustProofItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <figure className="hero-media">
              <img
                alt="PlateCheck preview interface sample"
                className="hero-media-image"
                loading="lazy"
                src="/hero-preview.svg"
              />
              <figcaption>Simple, clear recommendations. No jargon.</figcaption>
            </figure>
          </div>

          <form className="preview-form" onSubmit={handleSubmit}>
            <div className="form-row">
              <label>
                Website domain
                <input
                  aria-label="Website domain"
                  autoComplete="url"
                  name="domain"
                  onChange={(event) => setDomain(event.target.value)}
                  placeholder="mariaspizza.com"
                  type="text"
                  value={domain}
                />
              </label>

              <label>
                Email address
                <input
                  aria-label="Email address"
                  autoComplete="email"
                  name="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="owner@mariaspizza.com"
                  type="email"
                  value={email}
                />
              </label>
            </div>

            <button className="primary-button" disabled={isLoading} type="submit">
              {isLoading ? 'Scanning live pages...' : 'Get My Free Preview'}
            </button>

            {error ? <p className="form-error">{error}</p> : null}
            {statusMessage ? <p className="form-success scan-status">{statusMessage}</p> : null}
          </form>

          <div className="mini-stats">
            <div>
              <strong>2</strong>
              <span>free findings</span>
            </div>
            <div>
              <strong>$29</strong>
              <span>full audit</span>
            </div>
            <div>
              <strong>3 pages</strong>
              <span>live scan max</span>
            </div>
          </div>
        </section>
      </header>

      <main className="landing-main">
        <section className="section preview-stage">
          <div className="section-heading">
            <p className="eyebrow">Live preview</p>
            <h2>Here is what your free preview looks like.</h2>
          </div>

          <div className="preview-card live-preview-card preview-stage-card">
            <div className="card-header">
              <span className="eyebrow">Preview output</span>
              <span className="status-chip">Quick wins</span>
            </div>

            {preview ? (
              <div className="preview-result">
                <p className="preview-domain">Preview for {preview.normalizedDomain}</p>
                {typeof preview.score === 'number' ? (
                  <div className="score-pill">
                    <span>Website grade</span>
                    <strong>{preview.score}/100</strong>
                    <p className="micro-copy">
                      {preview.grade ? `${preview.grade} • ` : ''}
                      {preview.scoreLabel || 'Current conversion strength'}
                    </p>
                  </div>
                ) : null}

                {preview.scanMeta?.labels?.length ? (
                  <p className="preview-domain">
                    Reviewed: {preview.scanMeta.labels.slice(0, 3).join(', ')}
                  </p>
                ) : null}

                <h2>Your 2 biggest quick wins</h2>
                <div className="findings-grid">
                  {preview.findings.map((finding, index) => (
                    <article className="finding finding-card" key={`${finding.title}-${index}`}>
                      <p className="finding-index">0{index + 1}</p>
                      <div>
                        <h3>{finding.title}</h3>
                        <p>{finding.reason}</p>
                        {finding.evidence?.[0] ? (
                          <p className="finding-proof">{simplifyEvidenceLine(finding.evidence[0])}</p>
                        ) : null}
                        <p className="fix-line">
                          <strong>Do this:</strong> {finding.fix}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>

                {preview.upgradeTeaser ? <p className="upgrade-teaser">{preview.upgradeTeaser}</p> : null}

                <button className="secondary-button" disabled={isCheckingOut} onClick={handleCheckout} type="button">
                  {isCheckingOut ? 'Starting checkout...' : 'Unlock Full Audit for $29'}
                </button>
              </div>
            ) : (
              <div className="placeholder-result">
                <p className="preview-domain">For example: mariaspizza.com</p>
                <h2>Run your free preview to see your score and quick wins.</h2>
                <p>
                  You will get two clear fixes you can apply this week to help convert more visitors.
                </p>
                <div className="placeholder-list">
                  <span>Simple grade</span>
                  <span>2 quick wins</span>
                  <span>Clear next step</span>
                  <span>No fluff</span>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="section offer-section">
          <div className="section-heading">
            <p className="eyebrow">What you get for $29</p>
            <h2>High-value feedback you can use right away.</h2>
          </div>

          <div className="two-column-grid">
            <div className="content-panel">
              <p className="panel-label">Full audit deliverables</p>
              <ul className="feature-list">
                {fullAuditItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="content-panel warm-panel trust-proof-panel">
              <p className="panel-label">What owners want from this</p>
              <ul className="feature-list">
                {outcomeItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p>Built to be practical, fast to apply, and easy to understand.</p>
            </div>
          </div>
        </section>

        <section className="section steps-section">
          <div className="section-heading">
            <p className="eyebrow">How it works</p>
            <h2>Simple and fast.</h2>
          </div>

          <div className="steps-grid">
            {launchPlan.map((item, index) => (
              <article className="step-card" key={item}>
                <p className="finding-index">0{index + 1}</p>
                <p>{item}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section pricing-section" id="pricing">
          <div className="pricing-card">
            <div className="pricing-copy">
              <p className="eyebrow">One-time purchase</p>
              <h2>$29 Full Restaurant Website Audit</h2>
              <p className="hero-text">
                You get a practical roadmap for improving your homepage, menu access, and main
                order path without rebuilding your site.
              </p>
              <ul className="feature-list compact-list">
                <li>No subscription</li>
                <li>Clear fix-by-fix guidance</li>
                <li>Built for restaurant owners</li>
              </ul>
            </div>

            <div className="price-box">
              <p className="price">$29</p>
              <p className="price-note">One-time purchase</p>
              <button className="primary-button" disabled={isCheckingOut} onClick={handleCheckout} type="button">
                {isCheckingOut ? 'Starting checkout...' : 'Pay For Full Audit'}
              </button>
              <p className="muted-copy">Run the free preview first. Pay only if it is useful.</p>
              {checkoutMessage ? <p className="checkout-note">{checkoutMessage}</p> : null}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
