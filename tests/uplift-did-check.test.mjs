import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateDidUplift } from "../skills/incrementality-and-uplift/scripts/uplift-did-check.mjs";

describe("incrementality-and-uplift / uplift-did-check", () => {
  it("computes matched-control DiD lift on net-after-refund revenue cleanly", () => {
    // Treatment net: 10,000 -> 13,000 (+30%); Control net: 10,000 -> 11,000 (+10%)
    // Expected treatment post = 11,000 -> true incremental lift = +2,000 (+18.18%)
    const res = evaluateDidUplift({
      experimentName: "Collection Rewrite",
      elapsedDays: 35,
      minDurationDays: 28,
      preTrendCheck: { treatmentEarly: 9600, treatmentLate: 10000, controlEarly: 9700, controlLate: 10000 },
      treatmentPre: { grossRevenue: 12000, refunds: 2000, orders: 100 },
      treatmentPost: { grossRevenue: 15500, refunds: 2500, orders: 130 },
      controlPre: { grossRevenue: 11800, refunds: 1800, orders: 100 },
      controlPost: { grossRevenue: 13000, refunds: 2000, orders: 110 },
    });
    assert.equal(res.status, "valid_readout");
    assert.equal(res.refundBasis, "net_after_refund");
    assert.equal(res.naiveTreatmentGrowthPct, 30);
    assert.equal(res.controlGrowthPct, 10);
    assert.equal(res.incrementalLift, 2000);
    assert.equal(res.relativeLiftPct, 18.18);
  });

  it("blocks early peeking, flags pre-period parallel-trend violations, and flags active confounders", () => {
    const early = evaluateDidUplift({
      elapsedDays: 10,
      minDurationDays: 28,
      treatmentPre: { grossRevenue: 5000, refunds: 500, orders: 50 },
      treatmentPost: { grossRevenue: 6500, refunds: 500, orders: 65 },
      controlPre: { grossRevenue: 5000, refunds: 500, orders: 50 },
      controlPost: { grossRevenue: 5100, refunds: 500, orders: 51 },
    });
    assert.equal(early.status, "too_early_do_not_call");

    const badTrends = evaluateDidUplift({
      elapsedDays: 35,
      preTrendCheck: { treatmentEarly: 8000, treatmentLate: 10000, controlEarly: 10000, controlLate: 10000 },
      treatmentPre: { grossRevenue: 10000, refunds: 0, orders: 100 },
      treatmentPost: { grossRevenue: 12000, refunds: 0, orders: 120 },
      controlPre: { grossRevenue: 10000, refunds: 0, orders: 100 },
      controlPost: { grossRevenue: 10500, refunds: 0, orders: 105 },
    });
    assert.equal(badTrends.status, "parallel_trends_warning");

    const confounded = evaluateDidUplift({
      elapsedDays: 35,
      confounders: ["sitewide_black_friday_sale"],
      treatmentPre: { grossRevenue: 10000, refunds: 0, orders: 100 },
      treatmentPost: { grossRevenue: 14000, refunds: 0, orders: 140 },
      controlPre: { grossRevenue: 10000, refunds: 0, orders: 100 },
      controlPost: { grossRevenue: 11000, refunds: 0, orders: 110 },
    });
    assert.equal(confounded.status, "confounded_review_required");
  });
});
