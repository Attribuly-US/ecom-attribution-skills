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
