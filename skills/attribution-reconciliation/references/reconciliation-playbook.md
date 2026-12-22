# Attribution Reconciliation Playbook

## 1. Why Dashboards Never Sum to 100%
Ad platforms (Meta, Google Ads, TikTok, Pinterest) grade their own homework using overlapping click-through and view-through windows (e.g., 7-day click + 1-day view on Meta alongside 30-day click on Google Ads). When one customer sees an Instagram reel, clicks a Google Shopping ad, and converts via a reminder email, **all three platforms claim 100% of that order**.

**Hard Rule**: Separate **Business Outcomes** (deduplicated orders & net revenue in one source of truth) from **Channel Credit** (modeled or platform-claimed allocation). Never add platform-reported sales together to represent store revenue.

## 2. Tolerance Bands Before Escalating a Discrepancy
Small gaps are expected and do not indicate broken tracking:

| Comparison | Typical Expected Tolerance | Common Benign Causes |
|---|---|---|
| Store Ledger vs Payment Processor (Stripe/Shopify Payments) | `±2%–3%` | Payout lag, partial refunds, chargebacks, FX settlement timing |
| Store Ledger vs GA4 Purchase Revenue | `±5%–10%` | Ad blockers, ITP cookie expiration, consent-mode opt-outs, tax/shipping inclusion |
| Store Ledger vs Sum of Ad Platform Claims | Platform sum `1.15x–1.8x` truth | Overlapping click/view windows across platforms (not a bug — expected double-claiming) |

Any delta **outside** its declared tolerance band triggers a structured investigation (check currency/tax/shipping parity, timezone alignment, CAPI dedup match rate, or missing thank-you refresh guards).

## 3. Standard Attribution Readout Format
Always deliver:
1. **Decision Question** (what budget or channel decision this readout informs).
2. **Source of Truth** (system, date range, timezone, currency, gross vs net-after-refund).
3. **Reconciliation Table** (`System | Reported Orders | Reported Revenue | Delta vs Truth | Tolerance | Status`).
4. **Model Divergence Summary** (First-touch vs Linear vs Last-touch).
5. **Known Blind Spots & Next Tiebreaker Test** (e.g., geo holdout or matched-page DiD).
