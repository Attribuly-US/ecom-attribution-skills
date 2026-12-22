---
name: referrer-and-journey-hygiene
description: >-
  Use this skill when cleaning corrupted first-touch or last-touch attribution caused
  by payment gateways (Stripe/PayPal/Shop Pay/Klarna), OAuth login redirects,
  self-referrals, checkout-return organic visits, broken UTM governance, or
  cross-domain anonymous ID stitching without PII leakage.
---

# Referrer Exclusion, Journey Hygiene & Safe Cross-Domain Stitching

Clean noisy touchpoints **before** running any attribution model — uncleaned payment redirects, self-referrals, and checkout-return organic clicks quietly destroy first-touch and multi-touch accuracy.

## Core Workflow

1. **Strip Non-Marketing Technical Referrers**
   - Exclude payment gateways (`checkout.stripe.com`, `paypal.com`, `pay.shopify.com`, `shop.app`, `klarna.com`, `afterpay.com`, `adyen.com`), OAuth identity providers (`accounts.google.com`, `appleid.apple.com`, `login.microsoftonline.com`), own subdomains (self-referrals), and dev/staging hosts (`localhost`, `127.0.0.1`).
   - Preserve the real preceding marketing touch whenever a technical redirect interrupts checkout.
2. **Isolate Checkout-Only Assisted Visits**
   - Shoppers often pause on `/checkout` or `/cart`, Google the store for a promo code or shipping policy, and re-enter via organic search directly onto checkout/cart pages.
   - Keep the primary attribution ledger intact, but break out **`checkoutOnlyAssistedOrders`** (orders whose ONLY touchpoint for a channel was `/checkout`, `/cart`, `/account`, or `/login`) alongside **content-landing assisted orders** so checkout returns do not distort acquisition budgets.
3. **Audit UTM Naming & Channel Fragmentation**
   - Enforce lowercase, canonical `utm_source` / `utm_medium` pairs (detect casing splits like `Facebook` vs `facebook`, `cpc` vs `paid_social`, missing `utm_campaign`, or UTM tags accidentally placed on **internal** site links — which reset sessions and overwrite real first-touch attribution!).
4. **Fail-Closed PII Guard on Cross-Domain Stitching**
   - When passing an anonymous visitor identifier (`distinct_id` / `anon_id`) across a third-party checkout or booking domain for webhook identity merge:
     - **Only** decorate outbound links with an **anonymous** device/visitor ID — NEVER an email, phone number, or logged-in user UUID.
     - Fail closed: reject any ID containing `@`, phone-like digits, whitespace, overly long strings (`> 128` chars), or any ID that no longer equals `anonymousDeviceId`; when uncertain, append **nothing**.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| Payment gateway, OAuth, self-referral, and checkout-only organic isolation rules | [`references/referrer-exclusion-rules.md`](./references/referrer-exclusion-rules.md) |
| Internal-link UTM pollution, UTM naming governance, and fail-closed cross-domain PII guards | [`references/cross-domain-and-pii-guards.md`](./references/cross-domain-and-pii-guards.md) |

## Verification Script

```bash
node skills/referrer-and-journey-hygiene/scripts/journey-hygiene-audit.mjs <snapshot.json>
```

## Done Criteria

- Payment gateways, OAuth redirects, and self-referrals are removed before computing first/last/linear credit.
- Checkout-only assisted orders are broken out separately from content-landing assisted orders.
- Internal links carry zero `utm_*` parameters; outbound cross-domain link decorators pass fail-closed PII validation.
