# Multi-Touch Attribution Model Comparison Guide

Every attribution model encodes an explicit assumption about how buying decisions work:

| Model | Weighting Rule | What It Reveals Well | How It Misleads |
|---|---|---|---|
| **First-touch** | 100% to first non-excluded touch | Top-of-funnel discovery channels | Ignores retargeting, email, and closing content |
| **Last-touch** | 100% to final touch before checkout | Bottom-funnel closing mechanics | Over-credits branded search, email, coupon extensions, and direct |
| **Last non-direct** | 100% to last non-direct touch | Quick fix for direct return-visit noise | Still single-touch; ignores initial discovery |
| **Linear** | `1 / N` equally to every touch in the journey | Multi-step research journeys (apparel, home, high-AOV) | Gives a 5-second bounce the same weight as a deep category visit |
| **Time-decay** | Exponentially higher weight to touches closer to purchase (e.g., 7-day half-life) | Short-to-medium promo cycles | Under-credits early brand discovery |
| **Position-based (U-shaped)** | 40% first touch, 40% last touch, 20% split across middle touches | Balanced view of introducer + closer | Fixed 40/20/40 weights are still a heuristic |

## Diagnosing Channel Roles From Model Divergence
Compute `introducerRatio = firstTouchRevenue / lastTouchRevenue` per channel (when `lastTouchRevenue > 0`):
- **`introducerRatio >= 1.35`** → **Introducer / Demand Creator** (e.g., non-brand SEO, paid social prospecting, YouTube/influencer). Cutting spend because Last-touch ROAS looks weak will starve branded search and email 2–6 weeks later.
- **`introducerRatio <= 0.70`** → **Closer / Demand Harvester** (e.g., branded search, cart-abandonment email, coupon/affiliate extensions). Scaling spend indefinitely hits a ceiling because it harvests existing demand.
- **Between `0.70` and `1.35`** → **Balanced / Full-Funnel Contributor**.
