# Browser Pixel + Server-Side CAPI Deduplication & GA4 Channel Audits

## 1. Confirmed-Success Trigger & Thank-You Refresh Guards
- **Trigger only on confirmed order completion**: never fire `Purchase` on "Place Order" button clicks (counts declined cards and validation failures).
- **Guard thank-you / order-status pages**: shoppers frequently bookmark or refresh the order confirmation URL to check shipping status. Deduplicate client-side and server-side on canonical `order_id` so reloads never emit duplicate conversions.

## 2. Pixel + CAPI `event_id` Deduplication Contract
When sending `Purchase` via both browser pixel (Meta Pixel / Google Tag / TikTok Pixel) and server-side Conversions API (CAPI / Enhanced Conversions):
1. Both browser and server events for the same order MUST transmit the **identical `event_id`** (e.g., `purchase_<orderId>`) and identical `currency` and `value`.
2. **Healthy benchmarks**:
   - `dedupMatchRate = matchedEventIds / browserPurchases >= 90%` (`< 80%` → **critical double-counting risk**).
   - `browserEventsMissingId` / `serverEventsMissingId`: events with no `event_id`, which can't be deduplicated by ID. Any count above 0 is **critical**, and browser events missing an ID count as unmatched in `dedupMatchRate`.
   - `serverRecoveryCount = serverOnlyOrders` (orders captured by server CAPI that browser ad blockers/ITP missed — proves why server-side tracking matters).
   - `browserRefreshDuplicates`: browser events firing `> 1` time for the same `order_id` without deduplication.
   - `valueMismatchCount`: matched `event_id` pairs where browser `value` and server `value` diverge by `> 1%` (often tax/shipping included on one side and excluded on the other!).

## 3. GA4 AI Assistant & Organic Channel Hygiene
Verify that recognizable AI domains (`chatgpt.com`, `chat.openai.com`, `perplexity.ai`, `claude.ai`, `gemini.google.com`, `copilot.microsoft.com`) are explicitly routed into a dedicated AI channel group rather than left in generic `Referral`, and check for `Unassigned` traffic spikes caused by malformed `utm_medium` values.
