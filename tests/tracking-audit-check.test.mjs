import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  auditAiChannelMapping,
  auditPixelCapiDedup,
  validateEvidenceProvenance,
} from "../skills/tracking-and-capi-audit/scripts/tracking-audit-check.mjs";

describe("tracking-and-capi-audit / tracking-audit-check", () => {
  it("detects CAPI dedup drop, refresh duplicates, server recovery, and value mismatches", () => {
    const res = auditPixelCapiDedup({
      browserEvents: [
        { orderId: "o1", eventId: "p_o1", currency: "GBP", value: 100 },
        { orderId: "o1", eventId: "p_o1_reload", currency: "GBP", value: 100 },
        { orderId: "o2", eventId: "p_o2", currency: "GBP", value: 85 },
      ],
      serverEvents: [
        { orderId: "o1", eventId: "p_o1", currency: "GBP", value: 100 },
        { orderId: "o2", eventId: "p_o2", currency: "GBP", value: 95 },
        { orderId: "o3", eventId: "p_o3", currency: "GBP", value: 140 },
      ],
    });
    assert.equal(res.status, "critical_tracking_issue");
    assert.equal(res.browserRefreshDuplicates, 1);
    assert.equal(res.serverRecoveryCount, 1);
    assert.equal(res.valueMismatchCount, 1);
    assert.equal(res.matchedEventIds, 2);
  });

  const purchases = (n) =>
    Array.from({ length: n }, (_, i) => ({ orderId: `o${i}`, eventId: `p_o${i}`, currency: "GBP", value: 50 }));

  it("reports healthy tracking when every event has a matching event_id", () => {
    const res = auditPixelCapiDedup({ browserEvents: purchases(10), serverEvents: purchases(10) });
    assert.equal(res.status, "healthy");
    assert.equal(res.dedupMatchRate, 1);
    assert.equal(res.browserEventsMissingId, 0);
    assert.equal(res.serverEventsMissingId, 0);
  });

  it("flags some browser events missing event_id instead of reporting healthy", () => {
    const browserEvents = purchases(20);
    delete browserEvents[0].eventId;
    const res = auditPixelCapiDedup({ browserEvents, serverEvents: purchases(20) });
    assert.equal(res.browserEventsMissingId, 1);
    assert.equal(res.dedupMatchRate, 0.95);
    assert.equal(res.status, "critical_tracking_issue");
  });

  it("does not mistake browser events that all lack event_id for having no browser events", () => {
    const browserEvents = [null, "", "   "].map((eventId, i) => ({ ...purchases(3)[i], eventId }));
    const res = auditPixelCapiDedup({ browserEvents, serverEvents: purchases(3) });
    assert.equal(res.browserEventsMissingId, 3);
    assert.equal(res.dedupMatchRate, 0);
    assert.equal(res.status, "critical_tracking_issue");
  });

  it("flags server events missing event_id", () => {
    const serverEvents = purchases(20);
    delete serverEvents[0].eventId;
    const res = auditPixelCapiDedup({ browserEvents: purchases(20), serverEvents });
    assert.equal(res.serverEventsMissingId, 1);
    assert.equal(res.status, "critical_tracking_issue");
  });

  it("keeps the server-only status when there are no browser events", () => {
    const res = auditPixelCapiDedup({ browserEvents: [], serverEvents: purchases(3) });
    assert.equal(res.dedupMatchRate, null);
    assert.equal(res.status, "no_browser_events_check_server_only");
  });

  it("flags AI referrers misrouted to generic Referral and enforces Observed/Reported/Inferred rules", () => {
    const ch = auditAiChannelMapping([
      { referrerDomain: "chatgpt.com", assignedChannel: "Referral", sessions: 900 },
      { referrerDomain: "perplexity.ai", assignedChannel: "AI Assistant", sessions: 120 },
    ]);
    assert.equal(ch.misclassifiedCount, 1);

    const badProv = validateEvidenceProvenance([
      { id: "1", provenance: "Observed", method: "html only", claim: "No server-side CAPI exists" },
      { id: "2", provenance: "Guessed", method: "intuition", claim: "Probably broken" },
    ]);
    assert.equal(badProv.ok, false);
    assert.equal(badProv.invalid.length, 2);
  });
});
