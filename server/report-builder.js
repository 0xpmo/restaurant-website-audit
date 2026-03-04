import { analyzeWebsite } from './site-analyzer.js';

const fallbackFixes = [
  {
    title: 'Bring the main order CTA above the fold',
    impact: 'Visitors should not need to scroll before they know how to act.',
    action: 'Add one prominent order or reservation button in the hero.'
  },
  {
    title: 'Surface hours and location earlier',
    impact: 'Hidden basics cause drop-off from local traffic ready to visit now.',
    action: 'Place hours, address, and phone in the first two sections.'
  },
  {
    title: 'Reduce menu friction',
    impact: 'Extra clicks between homepage and menu lower intent-to-order conversion.',
    action: 'Add a direct menu link in the hero and the top navigation.'
  },
  {
    title: 'Strengthen social proof near the CTA',
    impact: 'Reviews and standout dishes increase confidence before the click.',
    action: 'Add review snippets, ratings, or featured items near the primary CTA.'
  },
  {
    title: 'Simplify the hero message',
    impact: 'A crowded hero makes the next step unclear on mobile.',
    action: 'Use one clear headline, one supporting sentence, and one primary CTA.'
  }
];

const optimizationItems = [
  {
    evidenceKey: 'hero-optimization',
    preview: {
      title: 'You can sharpen the hero message further',
      reason: 'Once the basics are in place, clearer positioning can lift conversions without a redesign.',
      fix: 'Lead with what you are best known for in one sharper headline.'
    },
    report: {
      title: 'Sharpen the hero value proposition',
      impact: 'A more specific opening message can increase action from first-time visitors.',
      action: 'Rewrite the hero around your strongest dish, experience, or reason to choose you tonight.'
    }
  },
  {
    evidenceKey: 'signature-items',
    preview: {
      title: 'You can sell signature items more aggressively',
      reason: 'Even strong sites convert better when the most compelling dishes appear earlier.',
      fix: 'Feature bestsellers or signature dishes closer to the first call to action.'
    },
    report: {
      title: 'Promote signature dishes earlier',
      impact: 'Stronger food merchandising can increase menu clicks and order intent.',
      action: 'Move bestsellers, combos, or signature items into the first two content sections.'
    }
  },
  {
    evidenceKey: 'location-optimization',
    preview: {
      title: 'You can make location discovery even easier',
      reason: 'For multi-location brands, faster location selection can remove friction before the first order.',
      fix: 'Move the location finder or nearest-store action closer to the first primary CTA.'
    },
    report: {
      title: 'Make location selection faster',
      impact: 'Reducing store-selection friction can increase ordering and visit intent on chain or multi-location sites.',
      action: 'Bring “find your nearest location” closer to the top of the page and near the first conversion action.'
    }
  },
  {
    evidenceKey: 'closing-cta',
    preview: {
      title: 'You can add one stronger closing push',
      reason: 'Many visitors need one more prompt before they order, reserve, or call.',
      fix: 'Repeat the primary CTA lower on the page with a concise final conversion section.'
    },
    report: {
      title: 'Add a stronger closing conversion section',
      impact: 'A second clear CTA can capture visitors who were not ready to act at the top.',
      action: 'Add a final section that repeats the main action with one clear reason to click now.'
    }
  }
];

const ISSUE_PENALTIES = {
  'primary-cta': 18,
  menu: 16,
  'hours-location': 14,
  'direct-action': 12,
  trust: 8,
  mobile: 8,
  'content-depth': 6,
  'hero-clarity': 5
};

function formatBusinessName(domain) {
  const segment = domain.split('.')[0] || 'Your Restaurant';
  const words = segment.split(/[-_]+/).filter(Boolean);

  if (words.length === 0) {
    return 'Your Restaurant';
  }

  return words
    .map((word) => `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`)
    .join(' ');
}

function clipText(value, maxLength = 110) {
  const trimmed = (value || '').trim();
  if (!trimmed) {
    return '';
  }

  return trimmed.length <= maxLength ? trimmed : `${trimmed.slice(0, maxLength - 1).trim()}...`;
}

function findAnchorTexts(page, matcher, limit = 3) {
  if (!page?.anchors?.length) {
    return [];
  }

  const matches = [];
  const seen = new Set();

  for (const anchor of page.anchors) {
    if (!anchor.text) {
      continue;
    }

    if (!matcher(anchor)) {
      continue;
    }

    const normalizedText = anchor.text.replace(/\s+/g, ' ').trim();
    if (!normalizedText || normalizedText.length > 70) {
      continue;
    }

    const label = clipText(normalizedText, 36);
    const key = label.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    matches.push(label);

    if (matches.length >= limit) {
      break;
    }
  }

  return matches;
}

function uniqueValues(values, limit = 4) {
  const seen = new Set();
  const result = [];

  for (const value of values) {
    const normalized = (value || '').trim();
    if (!normalized) {
      continue;
    }

    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(normalized);

    if (result.length >= limit) {
      break;
    }
  }

  return result;
}

function extractPositioningCue(page) {
  const source = `${page?.metaDescription || ''} ${page?.excerpt || ''} ${page?.title || ''}`;
  const matches = source.match(
    /\b(seafood|steakhouse|pizza|pizzeria|burger|burgers|sushi|ramen|taco|tacos|cocktails|brunch|coffee|pastries|bbq|barbecue|italian|mexican|thai|indian|mediterranean|bakery|cafe|grill|diner|fried chicken|wings)\b/gi
  );

  return uniqueValues(matches || [], 2).join(' and ');
}

function extractHighlightCue(page) {
  const source = page?.text || '';
  const match = source.match(
    /(?:best known for|featured dishes|signature dishes?|house favorites?)[:\s]+([^.;]{10,90})/i
  );

  if (!match?.[1]) {
    return '';
  }

  return clipText(match[1].replace(/\s+/g, ' ').trim(), 54);
}

function buildTrustProfile(page) {
  const sourceText = page?.text || '';
  const lower = sourceText.toLowerCase();

  return {
    hasRatings: /\b[1-5]\.[0-9]\b/.test(lower) || /\b\d+\s+(reviews|ratings?)\b/.test(lower) || /★★★★★|⭐/.test(sourceText),
    hasReviewLanguage: /\breviews?\b|\btestimonial\b|\bwhat (customers|guests|people) say\b/.test(lower),
    hasPressOrAwards:
      /\baward\b|\bfeatured in\b|\bas seen in\b|\bbest of\b|\bmichelin\b|\bjames beard\b|\btop-rated\b/.test(lower),
    hasStoryCredibility: /\bsince\s+\d{4}\b|\bfamily[- ]owned\b|\best\.?\s*\d{4}\b/.test(lower),
    hasSignatureLanguage: /\bbest known for\b|\bsignature\b|\bhouse favorite\b|\bbestseller\b|\bmost popular\b/.test(lower)
  };
}

function getMissingTrustElements(page) {
  const trust = buildTrustProfile(page);
  const missing = [];

  if (!trust.hasRatings) {
    missing.push('rating/review count');
  }
  if (!trust.hasReviewLanguage) {
    missing.push('review or testimonial language');
  }
  if (!trust.hasPressOrAwards) {
    missing.push('awards/press credibility');
  }
  if (!trust.hasSignatureLanguage) {
    missing.push('signature-item proof');
  }

  return {
    trust,
    missing
  };
}

function buildSiteProfile(analysis) {
  const homepage = analysis.pages[0];
  const orderLinks = findAnchorTexts(
    homepage,
    (anchor) => anchor.textLower.includes('order') || anchor.path.includes('order'),
    4
  );
  const reserveLinks = findAnchorTexts(
    homepage,
    (anchor) =>
      anchor.textLower.includes('reserve') ||
      anchor.textLower.includes('book') ||
      anchor.path.includes('reserve'),
    4
  );
  const menuLinks = findAnchorTexts(
    homepage,
    (anchor) => anchor.textLower.includes('menu') || anchor.path.includes('menu'),
    4
  );
  const locationLinks = findAnchorTexts(
    homepage,
    (anchor) =>
      anchor.textLower.includes('find') ||
      anchor.textLower.includes('location') ||
      anchor.textLower.includes('near') ||
      anchor.path.includes('location') ||
      anchor.path.includes('restaurant'),
    4
  );
  const primaryAction = orderLinks[0] || reserveLinks[0] || menuLinks[0] || '';
  const titleWords = (homepage?.title || '').trim().split(/\s+/).filter(Boolean);
  const titleLooksBrandOnly = Boolean(titleWords.length && titleWords.length <= 2);
  const hasSpeedCue = /\b(ready in|pickup in|delivery in|in \d{1,2}\s*min|minutes|fast pickup|quick pickup|express)\b/i.test(
    homepage?.text || ''
  );
  const trustSignals = getMissingTrustElements(homepage);

  return {
    homepage,
    orderLinks,
    reserveLinks,
    menuLinks,
    locationLinks,
    primaryAction,
    positioningCue: extractPositioningCue(homepage),
    highlightCue: extractHighlightCue(homepage),
    hasSpeedCue,
    trustSignals,
    titleLooksBrandOnly,
    hasDualFunnels: orderLinks.length > 0 && reserveLinks.length > 0,
    likelyChain:
      analysis.summary.hasLocationAccess &&
      (locationLinks.length > 0 || /\blocations\b|\bnear you\b|\bfind a location\b/i.test(homepage?.text || ''))
  };
}

function createOptimizationItem({ previewTitle, previewReason, previewFix, reportTitle, reportImpact, reportAction, evidenceKey }) {
  return {
    evidenceKey,
    preview: {
      title: previewTitle,
      reason: previewReason,
      fix: previewFix
    },
    report: {
      title: reportTitle,
      impact: reportImpact,
      action: reportAction
    }
  };
}

function buildSpecificSupplementalItems(analysis) {
  const profile = buildSiteProfile(analysis);
  const items = [];
  const actionSet = uniqueValues([...profile.orderLinks, ...profile.reserveLinks], 2).join(' vs. ');
  const actionLabel = profile.primaryAction || 'the primary CTA';

  if (profile.hasDualFunnels) {
    items.push(
      createOptimizationItem({
        previewTitle: 'Separate dine-in and takeout choices faster',
        previewReason:
          'You already support both reservations and ordering. The next gain is helping visitors pick the right path instantly.',
        previewFix: `Put "${actionLabel}" next to one clearly labeled alternate action in the hero.`,
        reportTitle: 'Separate dine-in and takeout paths earlier',
        reportImpact:
          'Strong sites convert better when the first screen makes the booking-vs-ordering choice obvious immediately.',
        reportAction: `Use a clear two-path hero that frames ${actionSet || 'booking and ordering'} without forcing extra scrolling.`,
        evidenceKey: 'direct-action'
      })
    );
  } else if (profile.reserveLinks.length) {
    items.push(
      createOptimizationItem({
        previewTitle: 'Make the reservation path feel more decisive',
        previewReason:
          'The booking path exists. The next lift is making it feel like the fastest, most confident action on the page.',
        previewFix: `Support "${profile.reserveLinks[0]}" with a tighter proof point or time-based prompt.`,
        reportTitle: 'Make reservations feel more immediate',
        reportImpact:
          'Even strong hospitality sites lift conversion when the book-now path feels more urgent and more premium.',
        reportAction: `Add a short urgency line beside "${profile.reserveLinks[0]}" such as tonight availability, patio seating, or a signature dining hook.`,
        evidenceKey: 'direct-action'
      })
    );
  } else if (profile.orderLinks.length) {
    items.push(
      createOptimizationItem({
        previewTitle: 'Push the takeout path harder',
        previewReason: profile.hasSpeedCue
          ? 'The ordering route exists. The next win is making convenience and menu value clearer before the click.'
          : 'The ordering route exists, but no strong speed cue was detected near the main action.',
        previewFix: profile.hasSpeedCue
          ? `Add one short value line above "${profile.orderLinks[0]}" that highlights a bestseller or combo.`
          : `Add one short speed promise above "${profile.orderLinks[0]}" (for example pickup timing).`,
        reportTitle: 'Sell the takeout value proposition harder',
        reportImpact:
          'Order-led sites convert better when the first CTA explains why ordering now is easy and worthwhile.',
        reportAction: profile.hasSpeedCue
          ? `Pair "${profile.orderLinks[0]}" with one immediate food-value cue like a bestseller, combo, or limited offer.`
          : `Pair "${profile.orderLinks[0]}" with one immediate speed cue like pickup timing or delivery window.`,
        evidenceKey: 'takeout-optimization'
      })
    );
  }

  if (profile.likelyChain) {
    items.push(
      createOptimizationItem({
        previewTitle: 'Make store selection feel instant',
        previewReason:
          'Multi-location brands lose momentum when visitors have to hunt for the nearest restaurant before they can act.',
        previewFix: 'Move the nearest-location handoff closer to the first primary CTA.',
        reportTitle: 'Reduce location-selection friction',
        reportImpact:
          'Chain and multi-location sites convert better when the nearest-store step is obvious before the visitor commits.',
        reportAction: `Bring ${profile.locationLinks[0] || 'the location finder'} into the first screen and connect it directly to the main conversion path.`,
        evidenceKey: 'location-optimization'
      })
    );
  }

  if (profile.highlightCue || profile.positioningCue || analysis.summary.hasMenuAccess) {
    const productCue = profile.highlightCue || profile.positioningCue || 'the strongest menu item';

    items.push(
      createOptimizationItem({
        previewTitle: 'Name the strongest sell-line earlier',
        previewReason:
          'Strong sites still lift conversion when the first CTA is attached to one specific, craveable reason to click.',
        previewFix: `Turn "${productCue}" into a named hero proof point instead of leaving it lower on the page.`,
        reportTitle: 'Merchandise one specific bestseller above the fold',
        reportImpact:
          'Specific food merchandising beats generic appetite language on already-competent restaurant sites.',
        reportAction: `Call out "${productCue}" near the first CTA so the page sells one concrete craving before it asks for the click.`,
        evidenceKey: 'signature-items'
      })
    );
  }

  if (profile.titleLooksBrandOnly || (profile.homepage?.metaDescription?.trim().length || 0) < 90) {
    const positioningCue = profile.positioningCue || 'the cuisine and occasion';

    items.push(
      createOptimizationItem({
        previewTitle: 'Lead with the positioning faster',
        previewReason:
          'A polished site can still convert better when the headline explains what kind of meal or experience this is immediately.',
        previewFix: `Spell out ${positioningCue} before the page leans on the brand name alone.`,
        reportTitle: 'Make the first message more specific',
        reportImpact:
          'Clearer positioning improves first-time visitor confidence without changing the rest of the funnel.',
        reportAction: `Rewrite the opening line so it names ${positioningCue} before repeating the brand or location cues.`,
        evidenceKey: 'hero-optimization'
      })
    );
  }

  if (analysis.summary.pageCount > 1) {
    items.push(
      createOptimizationItem({
        previewTitle: 'Repeat the strongest CTA more consistently',
        previewReason:
          'Once visitors move past the homepage, repeating the same next step keeps momentum high across the audit path.',
        previewFix: `Echo "${actionLabel}" on the menu and secondary pages, not just the homepage.`,
        reportTitle: 'Carry the primary CTA across every key page',
        reportImpact:
          'Cross-page consistency reduces hesitation after the first click, especially on menu and reservation flows.',
        reportAction: `Repeat "${actionLabel}" in the page sections you most expect visitors to hit next so the conversion path stays obvious.`,
        evidenceKey: 'closing-cta'
      })
    );
  }

  return items;
}

function buildEvidenceLines(analysis, key) {
  const homepage = analysis.pages[0];
  const lines = [];
  const homepageTitle = homepage?.title ? `Homepage title: ${clipText(homepage.title, 90)}` : '';
  const homepageMeta = homepage?.metaDescription
    ? `Meta description: ${clipText(homepage.metaDescription, 110)}`
    : '';
  const orderLinks = findAnchorTexts(
    homepage,
    (anchor) => anchor.textLower.includes('order') || anchor.path.includes('order')
  );
  const reserveLinks = findAnchorTexts(
    homepage,
    (anchor) =>
      anchor.textLower.includes('reserve') ||
      anchor.textLower.includes('book') ||
      anchor.path.includes('reserve')
  );
  const locationLinks = findAnchorTexts(
    homepage,
    (anchor) =>
      anchor.textLower.includes('find') ||
      anchor.textLower.includes('location') ||
      anchor.textLower.includes('waitlist') ||
      anchor.path.includes('location') ||
      anchor.path.includes('wait') ||
      anchor.path.includes('restaurant')
  );
  const menuLinks = findAnchorTexts(
    homepage,
    (anchor) => anchor.textLower.includes('menu') || anchor.path.includes('menu')
  );
  const trustSignals = getMissingTrustElements(homepage);
  const hasTakeoutSpeedCue = /\b(ready in|pickup in|delivery in|in \d{1,2}\s*min|minutes|fast pickup|quick pickup|express)\b/i.test(
    homepage?.text || ''
  );

  switch (key) {
    case 'fetch':
      if (analysis.fetchError) {
        lines.push(`Scan error: ${analysis.fetchError}`);
      }
      if (analysis.renderNote) {
        lines.push(analysis.renderNote);
      }
      break;
    case 'primary-cta':
      if (homepageTitle) {
        lines.push(homepageTitle);
      }
      lines.push(
        orderLinks.length || reserveLinks.length
          ? `Top action links detected: ${[...orderLinks, ...reserveLinks].slice(0, 3).join(', ')}`
          : 'No clear order or reservation links were detected on the homepage.'
      );
      break;
    case 'menu':
      lines.push(
        menuLinks.length
          ? `Menu links detected: ${menuLinks.join(', ')}`
          : 'No dedicated menu link was detected on the homepage.'
      );
      if (homepageTitle) {
        lines.push(homepageTitle);
      }
      break;
    case 'hours-location':
      lines.push(
        analysis.summary.hasHours
          ? 'Hours-related text was detected in the scan.'
          : 'No clear hours block was detected in the scanned pages.'
      );
      lines.push(
        analysis.summary.hasLocationAccess
          ? `Location access exists (${locationLinks.join(', ') || 'location-related links detected'}) but no obvious street address was found.`
          : 'No clear address or location-finder path was detected in the scanned pages.'
      );
      break;
    case 'hero-clarity':
    case 'hero-optimization':
      if (homepageMeta) {
        lines.push(homepageMeta);
      }
      if (homepageTitle) {
        lines.push(homepageTitle);
      }
      break;
    case 'direct-action':
      lines.push(
        orderLinks.length || reserveLinks.length
          ? `Action links found: ${[...orderLinks, ...reserveLinks].slice(0, 3).join(', ')}`
          : 'No direct order, reservation, or call action was detected in the scanned pages.'
      );
      if (homepageTitle) {
        lines.push(homepageTitle);
      }
      break;
    case 'trust':
      lines.push(analysis.summary.hasTrust
        ? 'Trust signals such as ratings, reviews, or recognitions were detected.'
        : `Missing trust elements near conversion actions: ${trustSignals.missing.slice(0, 3).join(', ') || 'ratings/reviews and signature-item proof'}.`);
      if (homepageMeta) {
        lines.push(homepageMeta);
      }
      break;
    case 'takeout-optimization':
      lines.push(
        orderLinks.length
          ? `Action links found: ${orderLinks.slice(0, 3).join(', ')}`
          : 'No direct order action was detected on the homepage.'
      );
      lines.push(
        hasTakeoutSpeedCue
          ? 'A speed cue exists, but merchandising language around the order action appears limited.'
          : 'No explicit speed cue such as pickup timing was detected near the order path.'
      );
      break;
    case 'mobile':
      lines.push(
        homepage?.hasViewport
          ? 'A viewport meta tag was detected on the homepage.'
          : 'No viewport meta tag was detected on the homepage.'
      );
      lines.push(
        homepage?.headingCount
          ? `The homepage includes ${homepage.headingCount} visible heading block(s).`
          : 'The homepage has very little structural heading markup.'
      );
      break;
    case 'content-depth':
      lines.push(`Average scanned page length: about ${analysis.summary.averageWordCount} words.`);
      lines.push(
        homepage?.headingCount
          ? `The homepage includes ${homepage.headingCount} heading block(s).`
          : 'The homepage includes very little structural content.'
      );
      break;
    case 'signature-items':
      lines.push(
        homepage?.imageCount
          ? `The homepage includes ${homepage.imageCount} image(s).`
          : 'The homepage shows very little product imagery in the HTML scan.'
      );
      if (menuLinks.length) {
        lines.push(`Menu access is present via: ${menuLinks.join(', ')}`);
      }
      break;
    case 'location-optimization':
      lines.push(
        locationLinks.length
          ? `Location-related links detected: ${locationLinks.join(', ')}`
          : 'This looks like a multi-location pattern, but the primary location action is not obvious early.'
      );
      if (homepageTitle) {
        lines.push(homepageTitle);
      }
      break;
    case 'closing-cta':
      lines.push(
        orderLinks.length || reserveLinks.length
          ? `Primary conversion links found: ${[...orderLinks, ...reserveLinks].slice(0, 3).join(', ')}`
          : 'The scan found limited repeated conversion actions across the page.'
      );
      lines.push(`Scanned ${analysis.summary.pageCount} page(s) in this audit.`);
      break;
    default:
      if (homepageTitle) {
        lines.push(homepageTitle);
      }
      break;
  }

  return lines.filter(Boolean).slice(0, 2);
}

function withEvidence(payload, evidence) {
  return {
    ...payload,
    evidence
  };
}

function selectIssues(analysis) {
  const issues = [];
  const { summary, pages, fetchSucceeded } = analysis;
  const homepage = pages[0];
  const profile = buildSiteProfile(analysis);
  const homepageMetaLength = homepage?.metaDescription?.trim().length || 0;
  const weakMessaging = homepageMetaLength > 0 && homepageMetaLength < 30;

  if (!fetchSucceeded) {
    issues.push({
      key: 'fetch',
      severity: 10,
      preview: {
        title: 'We could not fully load the site',
        reason:
          'The scan could not reliably fetch the homepage, which usually means the site is blocking requests, redirecting oddly, or returning non-HTML content.',
        fix: 'Check that the main site loads publicly over HTTPS and does not block standard browsers or bots.'
      },
      report: {
        title: 'Make the site easier to access programmatically',
        impact: 'If scanners and tools struggle to load the site, customers can hit reliability issues too.',
        action: 'Confirm the main domain serves a normal HTML homepage over HTTPS without blocking standard traffic.'
      },
      evidenceKey: 'fetch'
    });
  }

  if (!summary.hasPrimaryCta) {
    issues.push({
      key: 'primary-cta',
      severity: 9,
      preview: {
        title: 'Your main action is not obvious quickly',
        reason: 'Visitors should immediately see how to order, reserve, or call from the first screen.',
        fix: 'Move one clear primary CTA into the hero and reduce competing actions.'
      },
      report: {
        title: 'Bring the main order or reservation CTA above the fold',
        impact: 'Visitors should not need to scroll before they know how to act.',
        action: 'Make the first screen center on a single action, with one dominant CTA and fewer competing links.'
      },
      evidenceKey: 'primary-cta'
    });
  }

  if (!summary.hasMenuAccess) {
    issues.push({
      key: 'menu',
      severity: 8,
      preview: {
        title: 'Menu access is not easy enough to find',
        reason: 'If customers cannot reach the menu immediately, many will leave before intent turns into an order.',
        fix: 'Add a direct menu action near the top navigation and in the hero.'
      },
      report: {
        title: 'Reduce menu friction',
        impact: 'Extra clicks between the homepage and menu lower intent-to-order conversion.',
        action: 'Place a clear menu link in the header and repeat it in the hero section.'
      },
      evidenceKey: 'menu'
    });
  }

  if ((!summary.hasHours && !summary.hasLocationAccess) || (!summary.hasAddress && !summary.hasLocationAccess)) {
    issues.push({
      key: 'hours-location',
      severity: 8,
      preview: {
        title: 'Hours or location are not visible early enough',
        reason: 'First-time visitors often decide in seconds whether to visit now, call, or keep searching.',
        fix: 'Show hours, address, and phone near the top of the homepage.'
      },
      report: {
        title: 'Surface hours and location earlier',
        impact: 'Hidden basics cause drop-off from local traffic ready to visit now.',
        action: 'Move hours, address, and location context into the first two homepage sections.'
      },
      evidenceKey: 'hours-location'
    });
  }

  if (weakMessaging) {
    issues.push({
      key: 'hero-clarity',
      severity: 5,
      preview: {
        title: 'Your homepage message could explain the offer faster',
        reason: 'The core positioning is not being spelled out clearly enough for a first-time visitor.',
        fix: 'Use a clearer top-of-page message that explains what kind of experience or food you are known for.'
      },
      report: {
        title: 'Clarify the homepage value proposition',
        impact: 'Stronger positioning helps new visitors decide faster and trust the offer sooner.',
        action: 'Rewrite the opening message so it quickly explains the type of experience and what makes it distinct.'
      },
      evidenceKey: 'hero-clarity'
    });
  }

  if (!summary.hasOrderAction && !summary.hasReservationAction && !summary.hasPhone) {
    issues.push({
      key: 'direct-action',
      severity: 7,
      preview: {
        title: 'There is too much friction before a customer can act',
        reason: 'A restaurant site should make ordering, booking, or calling feel immediate.',
        fix: 'Expose one direct action above the fold and repeat it lower on the page.'
      },
      report: {
        title: 'Add a direct path to order, reserve, or call',
        impact: 'When visitors cannot act quickly, conversion intent drops fast.',
        action: 'Offer one primary action in the hero and repeat it near the bottom of the homepage.'
      },
      evidenceKey: 'direct-action'
    });
  }

  if (!summary.hasTrust) {
    const trustGaps = profile.trustSignals.missing.slice(0, 2).join(' and ') || 'ratings and signature proof';
    const trustReason =
      summary.hasOrderAction || summary.hasReservationAction
        ? 'Visitors can act, but they are not seeing enough proof to trust that click quickly.'
        : 'Without reviews, standout dishes, or credibility cues, visitors have less confidence to click.';

    issues.push({
      key: 'trust',
      severity: 6,
      preview: {
        title: 'Trust proof is too light near conversion actions',
        reason: trustReason,
        fix: `Add visible ${trustGaps} near the first CTA.`
      },
      report: {
        title: 'Strengthen social proof near the CTA',
        impact: 'Reviews and credibility cues increase confidence before the click.',
        action: `Place clear ${trustGaps} next to your primary call to action.`
      },
      evidenceKey: 'trust'
    });
  }

  if (!summary.hasViewport || (homepage && !homepage.hasViewport)) {
    issues.push({
      key: 'mobile',
      severity: 6,
      preview: {
        title: 'The mobile setup looks weaker than it should',
        reason: 'Poor mobile foundations increase bounce on the device most customers use first.',
        fix: 'Ensure the homepage is mobile-optimized and designed around one clear first action.'
      },
      report: {
        title: 'Tighten the mobile experience',
        impact: 'Mobile friction costs the fastest conversions first.',
        action: 'Use a viewport meta tag, larger tap targets, and a cleaner first screen built around one action.'
      },
      evidenceKey: 'mobile'
    });
  }

  if (
    summary.averageWordCount < 90 &&
    ((!homepage || homepage.headingCount < 3) || !summary.hasTrust)
  ) {
    issues.push({
      key: 'content-depth',
      severity: 4,
      preview: {
        title: 'The pages may not explain enough soon enough',
        reason: 'Thin pages often leave visitors unsure what to order or why this place stands out.',
        fix: 'Add clearer copy around your signature items, offers, and the next action.'
      },
      report: {
        title: 'Add stronger message clarity',
        impact: 'Thin copy makes it harder for visitors to understand what is worth doing next.',
        action: 'Use more specific copy around your food, experience, and the main customer action.'
      },
      evidenceKey: 'content-depth'
    });
  }

  return issues.sort((left, right) => right.severity - left.severity);
}

function buildScore(analysis, issues) {
  if (!analysis.fetchSucceeded) {
    return 54;
  }

  let score = 100;

  for (const issue of issues) {
    score -= ISSUE_PENALTIES[issue.key] || 0;
  }

  if (analysis.summary.pageCount < 2) {
    score -= 5;
  }

  return Math.min(96, Math.max(38, score));
}

function getScoreBand(score) {
  if (score >= 90) {
    return { label: 'Strong Foundation', grade: 'A', urgency: 'low' };
  }

  if (score >= 80) {
    return { label: 'Solid But Leaking', grade: 'B', urgency: 'medium' };
  }

  if (score >= 65) {
    return { label: 'Conversion Friction', grade: 'C', urgency: 'high' };
  }

  return { label: 'High Risk Funnel', grade: 'D', urgency: 'high' };
}

function buildPreviewPitch(score, issues, analysis) {
  if (!analysis.fetchSucceeded) {
    return 'Unlock the full audit for screenshot-backed diagnostics and a safer fallback plan for blocked or unstable scans.';
  }

  const topPenalty = issues.slice(0, 2).reduce((sum, issue) => sum + (ISSUE_PENALTIES[issue.key] || 4), 0);
  const projected = Math.min(96, score + Math.max(6, Math.round(topPenalty * 0.6)));
  const upside = Math.max(4, projected - score);

  return `Estimated upside: +${upside} points if the top fixes are implemented. The full audit gives page-level rewrite recommendations and proof screenshots.`;
}

function buildCopySuggestion(analysis, businessName) {
  const { summary } = analysis;
  const homepage = analysis.pages[0];
  const profile = buildSiteProfile(analysis);
  const weakMessaging = (homepage?.metaDescription?.trim().length || 0) < 30;
  const cta =
    profile.primaryAction ||
    (summary.hasOrderAction
      ? 'Order Now'
      : summary.hasReservationAction
        ? 'Reserve a Table'
        : summary.hasMenuAccess
          ? 'View Menu'
          : summary.hasPhone
            ? 'Call Now'
            : 'See Today’s Menu');

  const subheadingParts = [];

  if (!summary.hasMenuAccess) {
    subheadingParts.push('Make the menu visible immediately.');
  }
  if (!summary.hasHours || !summary.hasAddress) {
    subheadingParts.push('Show hours and location earlier.');
  }
  if (!summary.hasTrust) {
    subheadingParts.push('Add proof that builds confidence fast.');
  }

  if (!subheadingParts.length) {
    subheadingParts.push(
      weakMessaging
        ? `Explain ${profile.positioningCue || 'what makes the experience distinct'} before asking for the click.`
        : `Keep ${cta.toLowerCase()} obvious and tie it to one specific reason to click now.`
    );
  }

  return {
    headline: `${businessName} should feel like the easiest yes for tonight`,
    subheading: subheadingParts.join(' '),
    cta
  };
}

function buildMobileNotes(analysis) {
  const notes = [];

  if (!analysis.summary.hasViewport) {
    notes.push('Add a proper viewport meta tag so the layout scales correctly on phones.');
  }
  if (!analysis.summary.hasPrimaryCta) {
    notes.push('The first mobile screen should prioritize one action instead of forcing extra scanning.');
  }
  if (!analysis.summary.hasMenuAccess) {
    notes.push('Keep menu access visible in the header or first screen on mobile.');
  }
  if (!analysis.summary.hasHours || !analysis.summary.hasAddress) {
    notes.push('Surface hours and location higher so mobile visitors can make a quick decision.');
  }

  while (notes.length < 3) {
    notes.push('Buttons should be easy to tap and spaced farther apart on smaller screens.');
  }

  return notes.slice(0, 3);
}

function buildSummary(analysis, businessName, issues) {
  const profile = buildSiteProfile(analysis);

  if (!analysis.fetchSucceeded) {
    return `${businessName} could not be fully scanned live, so this report is using a conservative fallback. The first priority is making the site easier to fetch and then tightening the top-of-page conversion path.`;
  }

  const topIssue = issues[0];
  if (!topIssue) {
    if (profile.hasDualFunnels) {
      return `${businessName} already has a strong conversion base. The next gains are likely to come from making the reservation-vs-ordering choice faster and more visually decisive.`;
    }

    if (profile.likelyChain) {
      return `${businessName} already has a strong conversion base. The next gains are likely to come from faster location handoff and tighter cross-page consistency.`;
    }

    return `${businessName} already shows a solid conversion foundation. The next gains are likely to come from stronger product merchandising and tighter copy hierarchy.`;
  }

  return `${businessName} has usable foundations, but ${topIssue.report.title.toLowerCase()} is the clearest opportunity. The biggest upside is reducing friction in the first few seconds of the visit.`;
}

function buildStructure(analysis) {
  const structure = ['Hero with one clear CTA'];

  if (!analysis.summary.hasHours || !analysis.summary.hasAddress) {
    structure.push('Hours, location, and phone');
  }

  structure.push('Featured dishes or signature items');
  structure.push(analysis.summary.hasTrust ? 'Menu highlights or social proof' : 'Social proof and credibility');
  structure.push('Final CTA to order, reserve, or call');

  return structure;
}

function buildScanSummary(analysis) {
  if (!analysis.fetchSucceeded) {
    return `Live scan fallback used because the site could not be fetched reliably. ${analysis.renderNote || ''}`.trim();
  }

  const modeText =
    analysis.renderMode === 'browser'
      ? 'Rendered and scanned'
      : analysis.renderMode === 'snapshot'
        ? 'Analyzed'
        : 'Scanned';

  return `${modeText} ${analysis.summary.pageCount} page(s) live. ${analysis.renderNote || ''}`.trim();
}

function buildDetectedSignals(page) {
  const signals = [];

  if (page.hasPrimaryCta) {
    signals.push('Primary CTA detected');
  }
  if (page.hasMenuLink) {
    signals.push('Menu access detected');
  }
  if (page.hasOrderLink) {
    signals.push('Order action detected');
  }
  if (page.hasReservationLink) {
    signals.push('Reservation action detected');
  }
  if (page.hasLocationLink) {
    signals.push('Location access detected');
  }
  if (page.hasHours) {
    signals.push('Hours text detected');
  }
  if (page.hasAddress) {
    signals.push('Street address detected');
  }
  if (page.hasTrust) {
    signals.push('Trust signals detected');
  }

  return signals.slice(0, 4);
}

function buildPagesReviewed(analysis) {
  return analysis.pages.map((page) => ({
    label: page.label,
    url: page.url,
    title: page.title || page.url,
    excerpt:
      page.excerpt ||
      page.metaDescription ||
      (page.wordCount < 25
        ? 'The page loaded, but very little readable text was available in the HTML scan.'
        : ''),
    ctaLabels: page.ctaLabels || [],
    screenshotUrl: page.screenshotUrl || '',
    screenshotNote: page.screenshotNote || '',
    detectedSignals:
      buildDetectedSignals(page).length > 0
        ? buildDetectedSignals(page)
        : page.wordCount < 25
          ? ['Minimal readable text detected']
          : []
  }));
}

function buildSupplementalItems(analysis, count) {
  const items = [...buildSpecificSupplementalItems(analysis)];

  if (analysis.summary.hasPrimaryCta && analysis.summary.hasMenuAccess) {
    items.push(optimizationItems[0]);
  }

  if (analysis.summary.hasTrust || analysis.summary.hasOrderAction || analysis.summary.hasReservationAction) {
    items.push(optimizationItems[1]);
  }

  if (analysis.summary.hasLocationAccess && !analysis.summary.hasAddress && !analysis.summary.hasPhone) {
    items.push(optimizationItems[2]);
  }

  items.push(optimizationItems[3]);

  const unique = [];
  const seen = new Set();

  for (const item of items) {
    const key = item.report.title;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(item);
    if (unique.length >= count) {
      break;
    }
  }

  return unique;
}

function formatScanLabelSummary(pages) {
  const counts = new Map();

  for (const page of pages) {
    const label = (page?.label || '').trim() || 'page';
    counts.set(label, (counts.get(label) || 0) + 1);
  }

  if (!counts.size) {
    return 'no pages';
  }

  const parts = [];

  for (const [label, count] of counts.entries()) {
    parts.push(count > 1 ? `${label} x${count}` : label);
  }

  return parts.join(', ');
}

function deriveScreenshotSupport(analysis) {
  if (!analysis.pages.length) {
    return 'unavailable';
  }

  const screenshots = analysis.pages.filter((page) => page.screenshotUrl).length;

  if (screenshots === 0) {
    return analysis.renderMode === 'browser' ? 'partial' : 'unavailable';
  }

  if (screenshots === analysis.pages.length) {
    return 'available';
  }

  return 'partial';
}

function buildScanMeta(analysis, findings) {
  const evidenceCount = findings.reduce((sum, finding) => sum + (finding.evidence?.length || 0), 0);

  return {
    mode: analysis.renderMode === 'browser' ? 'browser' : analysis.renderMode === 'snapshot' ? 'snapshot' : 'fetch',
    pagesScanned: analysis.summary.pageCount,
    labels: analysis.pages.map((page) => page.label),
    evidenceCount,
    screenshotSupport: deriveScreenshotSupport(analysis)
  };
}

export function buildPreviewFromAnalysis(analysis) {
  const issues = selectIssues(analysis);
  const score = buildScore(analysis, issues);
  const scoreBand = getScoreBand(score);
  const findings = issues
    .slice(0, 2)
    .map((issue) => withEvidence(issue.preview, buildEvidenceLines(analysis, issue.evidenceKey || issue.key)));
  const supplemental = buildSupplementalItems(analysis, 2);
  let supplementalIndex = 0;

  while (findings.length < 2 && supplementalIndex < supplemental.length) {
    const supplementalItem = supplemental[supplementalIndex];
    findings.push(
      withEvidence(
        supplementalItem.preview,
        buildEvidenceLines(analysis, supplementalItem.evidenceKey)
      )
    );
    supplementalIndex += 1;
  }

  while (findings.length < 2) {
    const fallbackItem = optimizationItems[findings.length % optimizationItems.length];
    findings.push(withEvidence(fallbackItem.preview, buildEvidenceLines(analysis, fallbackItem.evidenceKey)));
  }

  const labelText = formatScanLabelSummary(analysis.pages);
  const scanPrefix =
    analysis.renderMode === 'browser'
      ? 'Rendered and scanned'
      : analysis.renderMode === 'snapshot'
        ? 'Analyzed'
        : 'Scanned';
  const scanSummary = analysis.fetchSucceeded
    ? `${scanPrefix} ${analysis.summary.pageCount} live page(s): ${labelText}. ${analysis.renderNote || ''}`.trim()
    : `Live scan could not complete: ${analysis.fetchError}. ${analysis.renderNote || ''}`.trim();

  return {
    normalizedDomain: analysis.domain,
    score,
    grade: scoreBand.grade,
    scoreLabel: scoreBand.label,
    urgency: scoreBand.urgency,
    scanMeta: buildScanMeta(analysis, findings),
    findings,
    scanSummary,
    upgradeTeaser: buildPreviewPitch(score, issues, analysis)
  };
}

export function buildAuditReportFromAnalysis(analysis) {
  const businessName = formatBusinessName(analysis.domain);
  const issues = selectIssues(analysis);
  const score = buildScore(analysis, issues);
  const fixes = issues
    .slice(0, 5)
    .map((issue) => withEvidence(issue.report, buildEvidenceLines(analysis, issue.evidenceKey || issue.key)));
  const supplemental = buildSupplementalItems(analysis, 5);
  let supplementalIndex = 0;

  while (fixes.length < 5 && supplementalIndex < supplemental.length) {
    const supplementalItem = supplemental[supplementalIndex];
    fixes.push(
      withEvidence(
        supplementalItem.report,
        buildEvidenceLines(analysis, supplementalItem.evidenceKey)
      )
    );
    supplementalIndex += 1;
  }

  while (fixes.length < 5) {
    fixes.push(
      withEvidence(
        fallbackFixes[fixes.length % fallbackFixes.length],
        buildEvidenceLines(analysis, 'closing-cta')
      )
    );
  }

  return {
    domain: analysis.domain,
    businessName,
    score,
    summary: buildSummary(analysis, businessName, issues),
    fixes,
    mobileNotes: buildMobileNotes(analysis),
    copy: buildCopySuggestion(analysis, businessName),
    structure: buildStructure(analysis),
    scanSummary: buildScanSummary(analysis),
    pagesReviewed: buildPagesReviewed(analysis)
  };
}

export async function buildPreviewResult(domain) {
  const analysis = await analyzeWebsite(domain);
  return buildPreviewFromAnalysis(analysis);
}

export async function buildAuditReport(domain) {
  const analysis = await analyzeWebsite(domain);
  return buildAuditReportFromAnalysis(analysis);
}
