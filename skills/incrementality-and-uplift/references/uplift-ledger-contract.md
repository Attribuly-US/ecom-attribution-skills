# Uplift Ledger & Forecast-vs-Realized Calibration Contract

## 1. Never Confuse Forecasted Opportunity With Realized Uplift
- **Opportunity forecast** (e.g., `"moving from rank 8 to rank 4 could add £400–£1,200/month"`): a pre-launch prioritization scenario.
- **Uplift ledger entry**: a post-launch empirical record tied to a concrete live change timestamp (`launchedAt`), matched control group, and actual post-period revenue.
- When a store has **`0` completed measurable changes** in the uplift ledger, report `"0 verified uplift records yet"` — never present scenario forecasts as realized ROI.

## 2. Gross vs Net-After-Refund Accounting
Apparel and footwear stores commonly experience 15%–35% return rates. A landing-page rewrite that boosts gross orders by `+12%` while doubling return rates (e.g., misleading fit claims) destroys margin.

**Rule**:
- Always subtract refunds/returns (`netRevenue = grossRevenue - refunds`) whenever refund records exist.
- If refund data is unavailable or still within the store's return window (e.g., 14–28 days after order), explicitly mark the readout `pre_refund_provisional` until the return window matures.

## 3. Keeping Attribution Basis Consistent Between Forecast & Review
If opportunity sizing uses **Organic Linear attributed revenue**, while the uplift ledger evaluates **Last-click pre-refund revenue**, forecast calibration breaks down. Always record `attributionModel` and `refundBasis` on both the forecast and the post-launch review so the two can be compared apples-to-apples.
