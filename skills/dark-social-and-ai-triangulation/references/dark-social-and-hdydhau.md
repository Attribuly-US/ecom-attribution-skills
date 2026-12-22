# Dark Social & Post-Purchase Self-Reported Attribution (HDYHAU)

## 1. Why Click Attribution Misses Dark Social
When a shopper hears about a brand in a WhatsApp group, Reddit thread, podcast, TikTok video they did not click, or ChatGPT recommendation, they later open a browser and type the brand name into Google (`branded_search`) or go directly to the URL (`direct`). Click tracking sees only the final `direct` or `branded_search` touch.

## 2. Post-Purchase HDYHAU Best Practices
- Place **one optional question** right after checkout confirmation: `"How did you first hear about us?"`
- Use randomized option order or open free text to prevent position bias.
- Always report **response rate** (`responses / totalOrders`) and **response count `n`**.
  - `responseRate < 10%` or `n < 30` → mark `low_coverage_directional_only`.
  - Never multiply a small survey share linearly into exact channel revenue without flagging selection/recall bias.

## 3. Measuring Concealment Gaps Honestly
Cross-tabulate each survey respondent's **click-attributed first touch** (`direct`, `branded_search`, `paid_search`, `organic_non_brand`, etc.) against their **normalized self-reported discovery source**:
- Orders where click attribution says `direct` or `branded_search` while the buyer explicitly wrote `"ChatGPT"`, `"Reddit"`, `"friend"`, or `"podcast"` quantify the **Dark Social / AI concealment gap**.
- Present this alongside (never overwriting) the click attribution ledger so finance and growth teams share one honest view.
