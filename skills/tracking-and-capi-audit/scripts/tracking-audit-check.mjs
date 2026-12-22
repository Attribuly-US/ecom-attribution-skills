#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Browser Pixel + Server CAPI Deduplication, Thank-You Refresh & Evidence-Grading Audit (zero deps).
 */

const VALID_PROVENANCE = new Set(["Observed", "Reported", "Inferred"]);
const AI_REFERRER_DOMAINS = [
  "chatgpt.com",
  "chat.openai.com",
  "perplexity.ai",
  "claude.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
];

/** True when an event carries a usable (non-blank) event_id. */
function hasEventId(e) {
  return e.eventId != null && String(e.eventId).trim() !== "";
}

/**
 * Audit browser pixel vs server CAPI Purchase events for event_id dedup match rate,
 * missing event_ids, server recovery, refresh duplicates, and value mismatches.
 * Events without an event_id cannot be deduplicated by ID, so browser events missing one
 * count as unmatched in dedupMatchRate.
 */
export function auditPixelCapiDedup({ browserEvents = [], serverEvents = [], valueTolerancePct = 0.01 }) {
  const browserByEventId = new Map();
  const browserOrderCounts = new Map();
  let browserRefreshDuplicates = 0;
  let browserEventsMissingId = 0;
  let serverEventsMissingId = 0;

  for (const e of browserEvents) {
    const oid = String(e.orderId ?? "");
    if (oid) {
      const prev = browserOrderCounts.get(oid) ?? 0;
      browserOrderCounts.set(oid, prev + 1);
      if (prev >= 1) browserRefreshDuplicates++;
    }
    if (!hasEventId(e)) {
      browserEventsMissingId++;
    } else if (!browserByEventId.has(e.eventId)) {
      browserByEventId.set(e.eventId, e);
    }
  }

  const serverByEventId = new Map();
  for (const e of serverEvents) {
    if (!hasEventId(e)) {
      serverEventsMissingId++;
    } else if (!serverByEventId.has(e.eventId)) {
      serverByEventId.set(e.eventId, e);
    }
  }

  let matchedEventIds = 0;
  let valueMismatchCount = 0;
  let currencyMismatchCount = 0;
  let browserOnlyCount = 0;

  for (const [eventId, b] of browserByEventId.entries()) {
    const s = serverByEventId.get(eventId);
    if (!s) {
      browserOnlyCount++;
      continue;
    }
    matchedEventIds++;
    if (b.currency && s.currency && String(b.currency).toUpperCase() !== String(s.currency).toUpperCase()) {
      currencyMismatchCount++;
    }
    const bv = Number(b.value ?? 0);
    const sv = Number(s.value ?? 0);
    if (sv > 0 && Math.abs(bv - sv) / sv > valueTolerancePct) {
      valueMismatchCount++;
    }
  }

  let serverRecoveryCount = 0;
  for (const eventId of serverByEventId.keys()) {
    if (!browserByEventId.has(eventId)) serverRecoveryCount++;
  }

  const uniqueBrowser = browserByEventId.size;
  const browserPurchases = uniqueBrowser + browserEventsMissingId;
  const dedupMatchRate =
    browserPurchases > 0 ? Math.round((matchedEventIds / browserPurchases) * 1000) / 1000 : null;
  const status =
    dedupMatchRate == null
      ? "no_browser_events_check_server_only"
      : dedupMatchRate < 0.8 ||
          browserEventsMissingId > 0 ||
          serverEventsMissingId > 0 ||
          browserRefreshDuplicates > 0 ||
          currencyMismatchCount > 0
        ? "critical_tracking_issue"
        : dedupMatchRate < 0.9 || valueMismatchCount > 0
          ? "warning_needs_tuning"
          : "healthy";

  return {
    status,
    uniqueBrowserEvents: uniqueBrowser,
    uniqueServerEvents: serverByEventId.size,
    matchedEventIds,
    dedupMatchRate,
    browserEventsMissingId,
    serverEventsMissingId,
    serverRecoveryCount,
    browserOnlyCount,
    browserRefreshDuplicates,
    valueMismatchCount,
    currencyMismatchCount,
  };
}

/** Check whether known AI referrers are mapped to an AI channel rather than generic Referral/Direct. */
export function auditAiChannelMapping(channelRows = []) {
  const misclassified = [];
  for (const row of channelRows) {
    const ref = String(row.referrerDomain ?? "").toLowerCase().replace(/^www\./, "");
    const channel = String(row.assignedChannel ?? "");
    const isAiRef = AI_REFERRER_DOMAINS.some((d) => ref === d || ref.endsWith(`.${d}`));
    if (isAiRef && !/ai|assistant|llm|agentic/i.test(channel)) {
      misclassified.push({
        referrerDomain: ref,
        assignedChannel: channel,
        sessions: Number(row.sessions ?? 0),
        fix: "Route into dedicated AI Assistant / Agentic Shopping channel group in GA4.",
      });
    }
  }
  return {
    rowsChecked: channelRows.length,
    misclassifiedCount: misclassified.length,
    misclassified,
  };
}

/** Validate that audit findings carry strict Observed / Reported / Inferred provenance labels. */
export function validateEvidenceProvenance(findings = []) {
  const invalid = [];
  for (const f of findings) {
    if (!VALID_PROVENANCE.has(f.provenance)) {
      invalid.push({ id: f.id ?? null, reason: `invalid_provenance:${String(f.provenance)}` });
    }
    // Ban claiming server tracking is absent based solely on HTML inspection
    if (
      f.provenance === "Observed" &&
      /no\s+server[- ]?side|missing\s+capi/i.test(String(f.claim ?? "")) &&
      /html\s+only|page\s+source/i.test(String(f.method ?? ""))
    ) {
      invalid.push({
        id: f.id ?? null,
        reason: "cannot_observe_absent_server_capi_from_html_alone",
      });
    }
  }
  return { ok: invalid.length === 0, checked: findings.length, invalid };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node tracking-audit-check.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const t = snap.trackingAudit ?? snap;
  console.log(
    JSON.stringify(
      {
        pixelCapiDedup: auditPixelCapiDedup(t),
        aiChannelMapping: auditAiChannelMapping(t.channelRows ?? []),
        provenanceValidation: validateEvidenceProvenance(t.findings ?? []),
      },
      null,
      2,
    ),
  );
}
