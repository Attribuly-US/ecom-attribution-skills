# ecom-attribution-skills

[简体中文](./README.zh-CN.md)

Production-tested **E-Commerce Attribution Reconciliation**, **Referrer & Journey Hygiene**, **Incrementality & Difference-in-Differences Uplift Verification**, **Server-Side CAPI / Tracking Audits**, and **Dark Social & AI Search Triangulation** — packaged as cross-agent skills with **zero-dependency runnable Node.js scripts** and automated unit tests.

Companion repository: [`Attribuly-US/ecom-seo-geo-skills`](https://github.com/Attribuly-US/ecom-seo-geo-skills) (Revenue-First E-Commerce SEO, Evidence-Grade GEO, Competitor Policies, API Cost Guardrails, and AI Agent Eval Gates).

---

## Why This Exists

Attribution dashboards disagree by design: ad networks double-claim overlapping sales, payment gateways (`checkout.stripe.com`, `paypal.com`) hijack last-touch credit, browser pixels miss server-side CAPI events, and short-window before/after comparisons mistake seasonal swings for causal lift.

Every skill and deterministic script here enforces concrete measurement guardrails:
- Separate **deduplicated source-of-truth revenue** (store/finance ledger) from **platform-claimed credit**, with explicit tolerance bands for refunds, taxes, FX, and timezone drift.
- Compare **First-touch, Last-touch, Last-non-direct, Linear, Time-decay, and Position-based (U-shaped)** side-by-side so model divergence reveals demand creation vs closing channels.
- Strip payment gateways, OAuth redirects, self-referrals, and **checkout-only organic return visits** before scoring journeys — and fail-closed against PII leaks in cross-domain URL decorators.
- Verify real incremental revenue via **matched-control Difference-in-Differences (DiD)** over 4–8 weeks with pre-period parallel-trend checks, peeking guards, and net-after-refund accounting.
- Audit browser pixel vs server-side **CAPI `event_id` deduplication** and tag every finding as **Observed / Reported / Inferred** (never claiming tracking is missing solely because HTML tags are absent).
- Triangulate **Dark Social & AI search blind spots** using post-purchase self-reported attribution (HDYHAU) + direct/branded search trends without fabricating conversion multipliers.

---

## Included Skills

| Skill | Focus | Runnable Script (Zero Deps) |
|---|---|---|
| [`attribution-reconciliation`](./skills/attribution-reconciliation/SKILL.md) | Source-of-truth vs ad platforms vs GA4 reconciliation, platform over-claim detection, 6-model MTA comparison & channel-role diagnosis | [`reconcile-attribution.mjs`](./skills/attribution-reconciliation/scripts/reconcile-attribution.mjs) |
| [`referrer-and-journey-hygiene`](./skills/referrer-and-journey-hygiene/SKILL.md) | Payment/OAuth/self-referral stripping, checkout-only assisted order isolation, UTM governance, fail-closed cross-domain PII leak guard | [`journey-hygiene-audit.mjs`](./skills/referrer-and-journey-hygiene/scripts/journey-hygiene-audit.mjs) |
| [`incrementality-and-uplift`](./skills/incrementality-and-uplift/SKILL.md) | 4–8 week matched-control Difference-in-Differences (DiD) uplift, pre-period parallel-trend check, peeking/promo confounder guards, net-after-refund ledger | [`uplift-did-check.mjs`](./skills/incrementality-and-uplift/scripts/uplift-did-check.mjs) |
| [`tracking-and-capi-audit`](./skills/tracking-and-capi-audit/SKILL.md) | Pixel + server-side CAPI `event_id` deduplication health, thank-you refresh duplicate detection, GA4 AI channel mapping, Observed/Reported/Inferred grading | [`tracking-audit-check.mjs`](./skills/tracking-and-capi-audit/scripts/tracking-audit-check.mjs) |
| [`dark-social-and-ai-triangulation`](./skills/dark-social-and-ai-triangulation/SKILL.md) | Post-purchase self-reported attribution (HDYHAU) normalization, direct & branded search correlation, 4-layer AI search attribution without fake multipliers | [`dark-social-triangulate.mjs`](./skills/dark-social-and-ai-triangulation/scripts/dark-social-triangulate.mjs) |

---

## Installation

### Claude Code
```bash
claude plugin marketplace add Attribuly-US/ecom-attribution-skills
claude plugin install ecom-attribution-skills
```

### Antigravity / Codex / Cursor / Open Agent Skills
Copy `skills/*` into your project's `.agents/skills/` (or `.cursor/skills/` / `~/.codex/skills/`), or reference `.agents/skills.json`.

---

## Quick Start (Zero `npm install`, Node >= 22)

```bash
# Run all automated unit tests
npm test

# Try all 5 standalone scripts against the included synthetic multi-channel store snapshot
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs examples/synthetic-attribution-snapshot.json
node skills/referrer-and-journey-hygiene/scripts/journey-hygiene-audit.mjs examples/synthetic-attribution-snapshot.json
node skills/incrementality-and-uplift/scripts/uplift-did-check.mjs examples/synthetic-attribution-snapshot.json
node skills/tracking-and-capi-audit/scripts/tracking-audit-check.mjs examples/synthetic-attribution-snapshot.json
node skills/dark-social-and-ai-triangulation/scripts/dark-social-triangulate.mjs examples/synthetic-attribution-snapshot.json
```

## License

[MIT](./LICENSE)
