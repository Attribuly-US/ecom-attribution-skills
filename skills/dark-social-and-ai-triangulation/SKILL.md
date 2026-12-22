---
name: dark-social-and-ai-triangulation
description: >-
  Use this skill when measuring invisible demand channels (Dark Social, podcasts,
  word-of-mouth, Reddit/community mentions, and AI search recommendations) by
  triangulating post-purchase "How Did You Hear About Us" (HDYHAU) surveys,
  branded search volume, direct traffic, and verified AI referrals without
  fabricating causal revenue multipliers.
---

# Dark Social, Direct Traffic & AI Search Blind-Spot Triangulation

Most high-intent discovery happens where click-based cookies cannot see: group chats, Reddit threads, YouTube reviews, podcasts, and ChatGPT/Gemini conversations. Measure these blind spots **honestly through triangulation** — never through invented industry multipliers.

## Core Workflow

1. **Normalize & Cluster Post-Purchase Self-Reported Attribution (HDYHAU)**
   - Collect a single optional post-checkout question ("How did you first hear about us?") as **free text or randomized options** (avoid fixed top-of-list order bias).
   - Normalize noisy free-text responses into canonical source buckets (`ai_assistant`, `reddit_community`, `word_of_mouth`, `podcast`, `tiktok_organic`, `instagram_organic`, `google_search`, `paid_ad`, `other`) while preserving verbatim quotes and response rate (`surveyResponses / totalOrders`).
   - Flag low survey coverage (`responseRate < 10%` or `responses < 30`) as directional only — never extrapolate a 4% survey share linearly into exact dollar revenue without noting response-bias risk.
2. **Cross-Check Click Attribution vs Self-Reported Discovery**
   - Identify **Dark Social / AI concealment gaps**: orders whose click-based attribution shows `direct` or `branded_search`, yet whose buyer self-reported `ChatGPT`, `Reddit`, `TikTok`, or `friend recommendation`.
   - Report the exact overlap count and share (`hiddenInDirectOrBrandedShare`) rather than overwriting the click ledger.
3. **Use the 4-Layer AI Search Attribution Framework**
   - Keep all four layers distinct and never divide mismatched scopes:
     1. **Layer 1 — Exposure**: target-market complete AI sampling mention rate & citation share (with `n` and cutoff date).
     2. **Layer 2 — Immediate Referral Behavior**: recognizable AI-referrer sessions (lower bound).
     3. **Layer 3 — Delayed / Dark-Social Correlation**: branded search clicks, direct landing visits, and HDYHAU `"ChatGPT / AI"` responses (reported as **correlation**, not proof of causality).
     4. **Layer 4 — Verified Business Outcome**: deduplicated orders with AI touchpoints + Linear attributed revenue (and eventually matched-control incrementality tests).
4. **Refuse Fabricated Multipliers**
   - Never apply arbitrary industry ratios (e.g., "1h/24h/7d halo multiplier" or "+40 visits/month per AI mention") to fabricate revenue credit for Dark Social or AI mentions.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| Post-purchase HDYHAU taxonomy, direct/branded concealment analysis, and response-bias rules | [`references/dark-social-and-hdydhau.md`](./references/dark-social-and-hdydhau.md) |
| 4-layer AI search attribution framework and anti-fabrication guardrails | [`references/ai-search-attribution-blindspots.md`](./references/ai-search-attribution-blindspots.md) |

## Verification Script

```bash
node skills/dark-social-and-ai-triangulation/scripts/dark-social-triangulate.mjs <snapshot.json>
```

## Done Criteria

- Survey responses are normalized with response rate and sample size disclosed.
- Direct/branded concealment gaps are quantified from matched order records without corrupting the click ledger.
- AI exposure, AI referral sessions, delayed branded/direct correlation, and verified orders remain strictly separated with zero invented multipliers.
