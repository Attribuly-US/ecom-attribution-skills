#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Referrer Exclusion, Journey Hygiene, UTM Governance & Fail-Closed PII Stitching Guard (zero deps).
 */

export const DEFAULT_EXCLUDED_REFERRER_PATTERNS = [
  /(?:^|\.)stripe\.com$/i,
  /(?:^|\.)paypal\.com$/i,
  /(?:^|\.)pay\.shopify\.com$/i,
  /(?:^|\.)shop\.app$/i,
  /(?:^|\.)klarna\.com$/i,
  /(?:^|\.)afterpay\.com$/i,
  /(?:^|\.)clearpay\.co\.uk$/i,
  /(?:^|\.)adyen\.com$/i,
  /(?:^|\.)accounts\.google\.com$/i,
  /(?:^|\.)appleid\.apple\.com$/i,
  /(?:^|\.)login\.microsoftonline\.com$/i,
  /(?:^|\.)auth0\.com$/i,
  /^localhost$/i,
  /^127\.0\.0\.1$/,
];

const CHECKOUT_PATH_RE = /^\/(?:checkout|checkouts|cart|account|login|orders)(?:\/|$)/i;

function extractHost(urlOrHost) {
  if (!urlOrHost) return "";
  const raw = String(urlOrHost).trim();
  try {
    const parsed = raw.includes("://") ? new URL(raw) : new URL(`https://${raw}`);
    return parsed.hostname.toLowerCase();
  } catch {
    return raw.toLowerCase().replace(/^www\./, "").split("/")[0];
  }
}

export function isExcludedTechnicalReferrer(referrer, ownDomains = []) {
  const host = extractHost(referrer);
  if (!host) return false;
  for (const pat of DEFAULT_EXCLUDED_REFERRER_PATTERNS) {
    if (pat.test(host)) return true;
  }
  for (const own of ownDomains) {
    const clean = String(own).toLowerCase().replace(/^www\./, "");
    if (host === clean || host.endsWith(`.${clean}`)) return true;
  }
  return false;
}

/**
 * Clean technical referrers from journeys and break out checkout-only assisted orders.
 */
export function auditJourneyHygiene({ journeys = [], ownDomains = [] }) {
  let technicalTouchesStripped = 0;
  let lastTouchHijacksPrevented = 0;
  let checkoutOnlyAssistedOrders = 0;
  const cleanedJourneys = [];

  for (const j of journeys) {
    const rawTouches = Array.isArray(j.touches) ? j.touches : [];
    const kept = [];
    for (const t of rawTouches) {
      if (isExcludedTechnicalReferrer(t.referrer, ownDomains)) {
        technicalTouchesStripped++;
        continue;
      }
      kept.push(t);
    }
    const rawLast = rawTouches.at(-1);
    const cleanLast = kept.at(-1);
    if (rawLast && cleanLast && rawLast.channel !== cleanLast.channel) {
      lastTouchHijacksPrevented++;
    }

    const organicTouches = kept.filter((t) => /organic/i.test(String(t.channel ?? "")));
    const isCheckoutOnlyOrganic =
      organicTouches.length > 0 &&
      organicTouches.every((t) => CHECKOUT_PATH_RE.test(String(t.landingPath ?? "")));
    if (isCheckoutOnlyOrganic) checkoutOnlyAssistedOrders++;

    cleanedJourneys.push({
      orderId: j.orderId,
      originalLastChannel: rawLast?.channel ?? null,
      cleanedLastChannel: cleanLast?.channel ?? null,
      isCheckoutOnlyOrganic,
      keptTouches: kept.length,
    });
  }

  return {
    journeysAudited: journeys.length,
    technicalTouchesStripped,
    lastTouchHijacksPrevented,
    checkoutOnlyAssistedOrders,
    cleanedJourneys,
  };
}

/**
 * Audit URLs for internal UTM pollution, uppercase fragmentation, and missing utm_medium.
 */
export function auditUtmGovernance({ urls = [], ownDomains = [] }) {
  const issues = [];
  const sourceVariants = new Map();

  for (const entry of urls) {
    const rawUrl = typeof entry === "string" ? entry : entry.url;
    const isInternalLink = typeof entry === "object" && entry.isInternalLink === true;
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      continue;
    }
    const src = parsed.searchParams.get("utm_source");
    const med = parsed.searchParams.get("utm_medium");
    const camp = parsed.searchParams.get("utm_campaign");
    const hasAnyUtm = src != null || med != null || camp != null;

    if (isInternalLink && hasAnyUtm) {
      issues.push({
        type: "internal_link_utm_pollution",
        severity: "high",
        url: rawUrl,
        detail: "Internal site link carries UTM parameters, which resets sessions and corrupts first-touch attribution.",
      });
    }
    if (src && !med) {
      issues.push({
        type: "missing_utm_medium",
        severity: "medium",
        url: rawUrl,
        detail: `utm_source="${src}" is missing utm_medium (causes Unassigned traffic in GA4).`,
      });
    }
    if (src) {
      const lower = src.toLowerCase();
      const set = sourceVariants.get(lower) ?? new Set();
      set.add(src);
      sourceVariants.set(lower, set);
      if (src !== lower) {
        issues.push({
          type: "uppercase_utm_source",
          severity: "low",
          url: rawUrl,
          detail: `Non-lowercase utm_source="${src}" fragments reporting.`,
        });
      }
    }
    if (!isInternalLink && ownDomains.length && src && isExcludedTechnicalReferrer(src, ownDomains)) {
      issues.push({
        type: "self_domain_utm_source",
        severity: "medium",
        url: rawUrl,
        detail: `utm_source="${src}" points to own domain.`,
      });
    }
  }

  const fragmentedSources = [...sourceVariants.entries()]
    .filter(([, variants]) => variants.size > 1)
    .map(([canonical, variants]) => ({ canonical, variants: [...variants] }));

  return { urlsChecked: urls.length, issueCount: issues.length, fragmentedSources, issues };
}

/**
 * Fail-closed PII guard before smuggling an anonymous visitor ID onto an outbound third-party URL.
 * Returns { safe: true, id } ONLY when guaranteed anonymous; otherwise returns { safe: false, id: null, reason }.
 */
export function validateAnonymousStitchId({ candidateId, anonymousDeviceId = null }) {
  if (typeof candidateId !== "string") {
    return { safe: false, id: null, reason: "missing_or_non_string" };
  }
  const id = candidateId.trim();
  if (id.length < 6 || id.length > 128) {
    return { safe: false, id: null, reason: "invalid_length" };
  }
  if (/\s/.test(id) || /[^\x21-\x7E]/.test(id)) {
    return { safe: false, id: null, reason: "invalid_characters" };
  }
  if (id.includes("@")) {
    return { safe: false, id: null, reason: "pii_email_detected" };
  }
  if (/^\+?[\d().-]{7,20}$/.test(id)) {
    return { safe: false, id: null, reason: "pii_phone_detected" };
  }
  if (anonymousDeviceId != null && id !== String(anonymousDeviceId).trim()) {
    return { safe: false, id: null, reason: "identity_mismatch_possible_logged_in_user" };
  }
  return { safe: true, id };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node journey-hygiene-audit.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const h = snap.hygiene ?? snap;
  console.log(
    JSON.stringify(
      {
        journeyHygiene: auditJourneyHygiene({
          journeys: h.journeys ?? [],
          ownDomains: h.ownDomains ?? [],
        }),
        utmAudit: auditUtmGovernance({
          urls: h.urls ?? [],
          ownDomains: h.ownDomains ?? [],
        }),
        stitchIdChecks: (h.stitchCandidates ?? []).map(validateAnonymousStitchId),
      },
      null,
      2,
    ),
  );
}
