import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  auditJourneyHygiene,
  auditUtmGovernance,
  isExcludedTechnicalReferrer,
  validateAnonymousStitchId,
} from "../skills/referrer-and-journey-hygiene/scripts/journey-hygiene-audit.mjs";

describe("referrer-and-journey-hygiene / journey-hygiene-audit", () => {
  it("strips Stripe/PayPal/OAuth/self-referrals and isolates checkout-only organic assisted orders", () => {
    assert.equal(isExcludedTechnicalReferrer("https://checkout.stripe.com/pay/cs_123", ["alderloom.example"]), true);
    assert.equal(isExcludedTechnicalReferrer("https://shop.alderloom.example/cart", ["alderloom.example"]), true);
    assert.equal(isExcludedTechnicalReferrer("https://google.co.uk", ["alderloom.example"]), false);

    const res = auditJourneyHygiene({
      ownDomains: ["alderloom.example"],
      journeys: [
        {
          orderId: "1",
          touches: [
            { channel: "organic_non_brand", referrer: "google.co.uk", landingPath: "/collections/coats" },
            { channel: "referral", referrer: "checkout.stripe.com", landingPath: "/checkout/thank-you" },
          ],
        },
        {
          orderId: "2",
          touches: [
            { channel: "paid_social", referrer: "instagram.com", landingPath: "/products/scarf" },
            { channel: "organic_brand", referrer: "google.co.uk", landingPath: "/checkout/shipping" },
          ],
        },
      ],
    });
    assert.equal(res.technicalTouchesStripped, 1);
    assert.equal(res.lastTouchHijacksPrevented, 1);
    assert.equal(res.cleanedJourneys[0].cleanedLastChannel, "organic_non_brand");
    assert.equal(res.checkoutOnlyAssistedOrders, 1);
  });

  it("flags internal UTM pollution, missing utm_medium, and casing fragmentation", () => {
    const res = auditUtmGovernance({
      ownDomains: ["alderloom.example"],
      urls: [
        { url: "https://alderloom.example/sale?utm_source=hero&utm_medium=banner", isInternalLink: true },
        { url: "https://alderloom.example/coats?utm_source=Facebook&utm_medium=paid_social" },
        { url: "https://alderloom.example/coats?utm_source=facebook" },
      ],
    });
    assert.ok(res.issues.some((i) => i.type === "internal_link_utm_pollution"));
    assert.ok(res.issues.some((i) => i.type === "missing_utm_medium"));
    assert.equal(res.fragmentedSources.length, 1);
  });

  it("fails closed on emails, phone numbers, and logged-in identity mismatches for cross-domain stitching", () => {
    assert.equal(
      validateAnonymousStitchId({ candidateId: "anon_8391abcdef", anonymousDeviceId: "anon_8391abcdef" }).safe,
      true,
    );
    assert.equal(
      validateAnonymousStitchId({ candidateId: "user@example.com", anonymousDeviceId: "anon_8391abcdef" }).reason,
      "pii_email_detected",
    );
    assert.equal(
      validateAnonymousStitchId({ candidateId: "+44-7700-900123" }).reason,
      "pii_phone_detected",
    );
    assert.equal(
      validateAnonymousStitchId({ candidateId: "user_uuid_999", anonymousDeviceId: "anon_8391abcdef" }).reason,
      "identity_mismatch_possible_logged_in_user",
    );
  });
});
