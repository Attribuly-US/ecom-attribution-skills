---
name: incrementality-and-uplift
description: >-
  Use this skill when proving whether SEO changes, landing-page rewrites, GEO fixes,
  or paid channel spend produced real incremental revenue using 4-8 week matched-control
  Difference-in-Differences (DiD) experiments, holdout tests, pre-period parallel-trend
  checks, peeking/confounder guards, and net-after-refund uplift ledgers.
---

# Incrementality & Difference-in-Differences (DiD) Uplift Verification

Attribution tells you where to look; **incrementality experiments** prove whether a change actually created net new revenue you would not have earned anyway.

## Core Workflow

1. **Pre-Register Every Experiment Before Launch**
   - Lock before go-live: treatment units (e.g., modified collection pages or test geos), matched control units (similar category/baseline traffic/seasonality), primary metric (**net revenue after refunds**, orders, organic clicks), minimum duration (**4–8 weeks** for SEO/e-commerce to absorb weekly & payday cycles), and minimum sample size.
   - Maintain a clean **uplift ledger**: when `0` measurable experiments exist, state honestly that incremental revenue is **unverified** rather than substituting scenario forecasts.
2. **Verify Pre-Period Parallel Trends First**
   - Compare treatment vs matched control across at least 2–4 pre-launch periods. If treatment and control were already diverging before launch (e.g., pre-period relative growth divergence `> 10%`), flag `parallel_trends_warning` — a raw before/after lift is not trustworthy.
3. **Compute Difference-in-Differences (DiD) on Net-After-Refund Revenue**
   - Always deduct refunds when refund data exists (`netRevenue = grossRevenue - refunds`; if only gross exists, label `pre_refund_gross` explicitly).
   - Compute:
     - `treatmentDelta = treatmentPost - treatmentPre`
     - `controlGrowthRate = (controlPost - controlPre) / controlPre`
     - `expectedTreatmentPost = treatmentPre * (1 + controlGrowthRate)`
     - `incrementalLift = treatmentPost - expectedTreatmentPost`
     - `relativeLiftPct = incrementalLift / expectedTreatmentPost`
4. **Enforce Peeking, Duration & Confounder Gates**
   - **No early stopping / peeking**: reject calls to declare a winner before the pre-registered duration elapses (`elapsedDays < minDurationDays` → `status: "too_early_do_not_call"`).
   - **Flag major confounders**: site-wide flash sales, stockouts on hero SKUs, seasonal peak transitions, or simultaneous tracking changes overlapping the test window downgrade certainty to `confounded_review_required`.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| Matched-control DiD design, parallel-trend checks, peeking rules, and confounder checklists | [`references/experiment-design-gates.md`](./references/experiment-design-gates.md) |
| Net-after-refund uplift ledger contract and reconciling forecasts vs realized lift | [`references/uplift-ledger-contract.md`](./references/uplift-ledger-contract.md) |

## Verification Script

```bash
node skills/incrementality-and-uplift/scripts/uplift-did-check.mjs <snapshot.json>
```

## Done Criteria

- Realized lift uses matched-control DiD rather than naive before/after comparison.
- Pre-period parallel trends, minimum duration (no peeking), refund deductions, and promotional confounders are explicitly verified.
- Unmeasured or empty uplift ledgers are reported candidly as unverified.
