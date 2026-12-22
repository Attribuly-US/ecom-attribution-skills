import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compareAttributionModels,
  reconcileSources,
} from "../skills/attribution-reconciliation/scripts/reconcile-attribution.mjs";

describe("attribution-reconciliation / reconcile-attribution", () => {
  it("flags platform over-claiming and checks analytics/finance tolerance bands against source of truth", () => {
    const out = reconcileSources({
      sourceOfTruth: { name: "Shopify", currency: "GBP", orders: 1000, netRevenue: 100000 },
      reportedSources: [
        { name: "Stripe", kind: "finance", orders: 995, revenue: 101800, tolerancePct: 0.03 },
        { name: "GA4", kind: "analytics", orders: 820, revenue: 80000, tolerancePct: 0.1 },
        { name: "Meta Ads", kind: "ad_platform", orders: 600, revenue: 65000 },
        { name: "Google Ads", kind: "ad_platform", orders: 620, revenue: 70000 },
      ],
    });
    assert.equal(out.reconciliationRows[0].status, "within_tolerance");
    assert.equal(out.reconciliationRows[1].status, "investigate_outside_tolerance");
    assert.equal(out.adPlatformClaimSum.overClaimDetected, true);
    assert.equal(out.adPlatformClaimSum.overClaimRatioVsTruth, 1.35);
  });

  it("scores 6 MTA models cleanly and classifies introducers vs closers from first/last divergence", () => {
    const res = compareAttributionModels([
      {
        orderId: "1",
        netRevenue: 100,
        touches: [
          { channel: "organic_non_brand", daysBeforeOrder: 12 },
          { channel: "email", daysBeforeOrder: 1 },
        ],
      },
      {
        orderId: "2",
        netRevenue: 100,
        touches: [
          { channel: "organic_non_brand", daysBeforeOrder: 10 },
          { channel: "direct", daysBeforeOrder: 0 },
        ],
      },
    ]);
    assert.equal(res.byModel.first_touch.organic_non_brand, 200);
    assert.equal(res.byModel.last_non_direct.organic_non_brand, 100);
    assert.equal(res.byModel.last_non_direct.email, 100);
    assert.equal(res.byModel.linear.organic_non_brand, 100);
    assert.equal(res.byModel.position_based.organic_non_brand, 100);
    assert.ok(res.byModel.time_decay.email > res.byModel.time_decay.organic_non_brand * 0.5);

    const orgRole = res.channelRoles.find((r) => r.channel === "organic_non_brand");
    const emailRole = res.channelRoles.find((r) => r.channel === "email");
    assert.equal(orgRole.role, "introducer_demand_creator");
    assert.equal(emailRole.role, "closer_demand_harvester");
  });
});
