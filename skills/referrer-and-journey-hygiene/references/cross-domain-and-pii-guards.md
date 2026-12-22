# UTM Governance & Fail-Closed Cross-Domain PII Guards

## 1. UTM Governance Checks
1. **Never put `utm_*` parameters on internal site links** (homepage banners, nav links, in-article CTAs). Clicking an internal link with UTMs starts a new session and overwrites the visitor's genuine acquisition source with `"internal_banner"`.
2. **Enforce lowercase canonical values**: `Facebook` vs `facebook` vs `fb` fragments channel reporting.
3. **Require complete core tags on paid/email campaigns**: `utm_source` + `utm_medium` + `utm_campaign` (plus `utm_content` for creative tests). Flag bare `utm_source` with missing `utm_medium` (GA4 dumps it into `Unassigned`).

## 2. Cross-Domain Anonymous ID Stitching (Fail-Closed PII Guard)
When a conversion finishes on a third-party domain you do not control (hosted checkout, booking widget, external form), a common pattern is decorating outbound CTA URLs with an anonymous session/device ID (`?metadata[anon_id]=<id>`) so the webhook can merge the purchase back onto the marketing journey.

**Non-negotiable fail-closed rules**:
1. **Only pass an anonymous device/visitor ID** — NEVER pass an email address, phone number, full name, or authenticated user ID. Once a user has called `identify(email)`, leaking that ID onto a shared/forwarded URL corrupts profiles whenever someone else books or buys via that link.
2. **Reject & emit nothing (`null`)** if the candidate ID:
   - contains `@` (email),
   - matches a phone-number pattern (`>= 7` digits with optional `+`/`-`/`()` and no anonymous prefix),
   - contains whitespace or URL-unsafe control characters,
   - exceeds `128` characters or is shorter than `6` characters,
   - differs from `anonymousDeviceId` when both are provided (indicating identity already transitioned to a known user).
3. When any check fails, **fail closed**: leave the outbound link undecorated rather than risking PII leakage or identity corruption.
