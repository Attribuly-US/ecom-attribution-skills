---
name: attribution-reconciliation
description: >-
  Use this skill when reconciling conflicting revenue or conversion counts across
  Shopify/finance ledgers, ad platforms (Meta/Google/TikTok), GA4, and multi-touch
  attribution (MTA), diagnosing platform over-claiming, or comparing First-touch,
  Linear, Time-decay, Position-based, and Last-touch channel credit.
---

# E-Commerce Attribution Reconciliation & Multi-Touch Comparison

Deliver a clear, defensible **Attribution Readout** that separates deduplicated business outcomes from platform-claimed credit and turns disagreements across models into actionable budget and channel insights.

## Core Workflow

1. **Anchor on One Deduplicated Source of Truth**
   - Declare the exact source of truth for orders and net revenue (store/ERP/finance ledger), date range (`from`, `to`), timezone, store currency, and whether amounts are **gross (pre-refund)** or **net (post-refund)**.
   - Never sum ad-platform-reported conversions to represent total store sales — overlapping attribution windows and view-through credit cause platform totals to exceed actual orders by 20%–100%+.
2. **Quantify Deltas Against Explicit Tolerance Bands**
   - Compare every reporting system (Meta, Google Ads, TikTok, GA4, MTA) against the source-of-truth ledger.
   - Define expected tolerance bands (e.g., `±3%` for refunds/FX/timezone alignment; flag deltas exceeding tolerance for concrete root-cause investigation).
   - Report **platform over-claim ratio** (`sum(platformClaimedRevenue) / truthRevenue`) transparently.
3. **Compare Multiple Attribution Models Side-by-Side**
   - Every single model encodes an opinion: First-touch favors demand creation, Last-touch favors bottom-funnel capture (branded search / direct / email), Linear treats all touches equally, Time-decay weights recent touches, and Position-based (40/20/40) rewards introducer + closer.
   - Score ordered customer journeys across models and inspect the **First-touch vs Last-touch ratio** per channel:
     - `firstTouch / lastTouch >= 1.35` → **demand creator / introducer** (cutting it starves bottom-funnel channels later).
     - `firstTouch / lastTouch <= 0.70` → **closer / harvester** (do not credit it with creating demand it merely closed).
4. **Deliver an Attribution Readout, Never a Raw Table Dump**
   - Include: decision question, source of truth, reconciliation table with tolerances, model-divergence readout, known blind spots, and one concrete tiebreaker experiment when attribution alone cannot settle a budget call.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| Source-of-truth selection, platform over-claim math, tolerance bands, and Readout template | [`references/reconciliation-playbook.md`](./references/reconciliation-playbook.md) |
| Scoring journeys across 6 MTA models and diagnosing introducer vs closer channels | [`references/model-comparison-guide.md`](./references/model-comparison-guide.md) |

## Verification Script

```bash
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs <snapshot.json>
```

With a Shopify order export and a Meta Ads report, skip the JSON step:

```bash
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs --shopify <orders.csv> --meta <report.csv>
```

- **Don't open the Shopify CSV or load it into context.** It contains customer names, emails and addresses. Run the script, which prints totals only.
- Report every entry in `importSummary.warnings` with the result.
- If a Meta column isn't recognized, the error lists the available columns. Confirm the right one with the user, then pass `--meta-revenue-column` or `--meta-orders-column`.
- Add other platforms with `--ad-total "Google Ads=64000:610"` (revenue, then orders). Run with `--help` for all options.
- Revenue includes tax and shipping. Say so when comparing it with ad platforms that may exclude them.

## Done Criteria

- Source of truth, currency, timezone, and gross-vs-net refund basis are stated up front.
- Deduplicated truth revenue is never summed with platform-claimed conversions.
- Every delta outside its declared tolerance band carries a concrete diagnostic next step.
- Multi-touch channel roles (introducer vs closer) are quantified from ordered journeys rather than intuition.
