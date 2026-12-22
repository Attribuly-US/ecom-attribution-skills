# Referrer Exclusion & Checkout-Return Isolation Rules

## 1. Technical Referrers That Must Be Stripped
Never award acquisition or closing credit to technical redirects that interrupt an active session:
- **Payment & BNPL gateways**: `checkout.stripe.com`, `js.stripe.com`, `paypal.com`, `www.paypal.com`, `pay.shopify.com`, `shop.app`, `klarna.com`, `pay.klarna.com`, `afterpay.com`, `clearpay.co.uk`, `adyen.com`, `3ds.*`, `acs.*` (3D Secure bank verification).
- **OAuth & SSO logins**: `accounts.google.com`, `appleid.apple.com`, `login.microsoftonline.com`, `auth0.com`.
- **Self-referrals**: the store's own primary domain and subdomains (e.g., `shop.example.com`, `checkout.example.com`, `blog.example.com`) when crossing between marketing pages and hosted checkout.
- **Dev / QA environments**: `localhost`, `127.0.0.1`, `*.ngrok.io`, preview deploy URLs.

When a touchpoint matches the exclusion list, drop it from the marketing journey so the true preceding marketing channel retains credit.

## 2. Isolating Checkout-Only Assisted Visits
In e-commerce, shoppers frequently reach `/checkout` or `/cart`, open a new tab to search `"BrandName discount code"` or `"BrandName returns"`, click an organic result, and immediately return to complete checkout.
- **Do not silently delete** these orders from the primary store attribution ledger (that creates confusion against the merchant's attribution tool).
- **Explicitly break out**:
  - `checkoutOnlyAssistedOrders`: orders whose **only** organic (or channel) landing paths were `/checkout*`, `/cart*`, `/account*`, or `/login*`.
  - `contentLandingAssistedOrders`: orders where the channel touched at least one real content/category/product/blog landing page.
- Prioritize SEO and acquisition investments using `contentLandingAssistedOrders` so checkout-return searches do not mask underperforming landing pages.
