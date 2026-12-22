---
name: tracking-and-capi-audit
description: >-
  Use this skill when auditing e-commerce conversion tracking, browser pixel vs
  server-side Conversions API (CAPI) event_id deduplication, thank-you page refresh
  duplicate orders, GA4 channel/AI-assistant grouping, or enforcing Observed vs
  Reported vs Inferred evidence grading in analytics audits.
---

# Conversion Tracking, Server-Side CAPI & Evidence-Grading Audit

Audit browser and server-side conversion pipelines without jumping to false conclusions or introducing duplicate tracking.

## Core Workflow

1. **Apply Strict Evidence Provenance (`Observed / Reported / Inferred`)**
   - Tag every single audit claim with how you know it:
     - **Observed**: directly verified in fetched HTML, network payloads, event logs, server exports, or published GTM containers.
     - **Reported**: stated by the merchant/engineer without direct tool verification.
     - **Inferred**: reasoned from indirect signals (must be labeled inferred — never dressed up as observed).
   - **Critical rule**: never declare tracking "missing" solely because no pixel tag appears in page HTML — server-side CAPI, Shopify native channels, sGTM, or webhook pipelines leave **zero trace** in client HTML! Always ask/check for server-side senders before recommending a new tag (adding a second sender creates silent double-counting).
2. **Verify Confirmed-Success Triggers & Refresh Guards**
   - Conversions must fire on **confirmed order completion**, never on submit-button clicks (which count failed payments and bots).
   - Thank-you / order-status pages must deduplicate by `order_id` so page reloads, bookmark revisits, or shipping-check visits do not fire duplicate `Purchase` events.
3. **Audit Browser Pixel + Server CAPI `event_id` Deduplication**
   - Verify browser `Purchase` events and server CAPI `Purchase` events share the **exact same `event_id`** (e.g., `order_<orderId>`) and matching currency/value.
   - Measure:
     - `dedupMatchRate = matchedEventIds / browserPurchaseCount` (healthy target `>= 90%`; `< 80%` risks severe double-counting on ad platforms).
     - `browserEventsMissingId` / `serverEventsMissingId`: events with no `event_id`; any count above 0 is critical because they can't be deduplicated by ID.
     - `serverRecoveryCount`: server-only orders recovered when ad blockers/ITP blocked the browser pixel.
     - `duplicateOrderRate`: orders firing more than once without matching `event_id`.
4. **Verify GA4 AI & Organic Channel Classification**
   - Check that recognizable AI referrers (`chatgpt.com`, `perplexity.ai`, `claude.ai`, `gemini.google.com`, `copilot.microsoft.com`) map cleanly into a dedicated AI channel group rather than polluting `Referral` or `Direct`, while noting that clickless/in-app AI visits remain undercounted.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| Pixel + CAPI `event_id` deduplication thresholds, refresh guards, and GA4 channel audits | [`references/server-side-dedup-and-capi.md`](./references/server-side-dedup-and-capi.md) |
| Mandatory `Observed / Reported / Inferred` labeling and minimal-reversible-fix discipline | [`references/evidence-grading-rules.md`](./references/evidence-grading-rules.md) |

## Verification Script

```bash
node skills/tracking-and-capi-audit/scripts/tracking-audit-check.mjs <snapshot.json>
```

## Done Criteria

- Every finding carries an explicit `Observed`, `Reported`, or `Inferred` provenance label.
- Pixel + CAPI `event_id` dedup match rate, server recovery rate, and thank-you refresh duplicate rate are quantified.
- No new tracking tag is recommended without first ruling out existing server-side senders.
