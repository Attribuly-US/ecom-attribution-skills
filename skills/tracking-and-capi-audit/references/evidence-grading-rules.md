# Evidence Provenance Grading (`Observed / Reported / Inferred`)

## 1. Mandatory Source Tagging
Every claim in a tracking or attribution audit MUST state how it was established:

| Provenance Tag | Definition | Example |
|---|---|---|
| **Observed** | Directly seen in fetched HTML, live network request, GTM container export, server log, or platform API response | `"Observed: browser Purchase fired twice on reload for order #1042 with different event_ids"` |
| **Reported** | Stated by the merchant, developer, or agency without direct verification | `"Reported: store owner states Shopify native Meta CAPI is enabled"` |
| **Inferred** | Reasoned from indirect symptoms or patterns | `"Inferred: 28% value delta between GA4 and Stripe is likely tax/shipping exclusion on the browser tag"` |

**Ban**: Never present an `Inferred` guess as `Observed`, and never claim a tracking integration is missing purely because you did not see a `<script>` tag in the page HTML (server-side CAPI, Shopify native channels, sGTM, and backend webhooks leave **zero** client HTML footprint).

## 2. Diagnostic Discipline
1. **A symptom is a diagnosis request, not a mandate to add new tags**: adding a second tracking sender before confirming what already runs server-side is the #1 cause of silent double-counting.
2. **Tag firing ≠ conversion arriving**: verifying GTM Preview or browser network `200 OK` proves the tag executed; only the destination platform's Events Manager / server log proves the conversion arrived and deduplicated.
3. **"Cause not yet confirmed" is a valid finding**: list what was ruled out, what could not be accessed, and the single minimal check that resolves it.
4. **Minimal reversible fix first**: prefer flipping a settings toggle (e.g., adding `checkout.stripe.com` to referral exclusions or syncing `event_id`) over proposing a full martech migration.
