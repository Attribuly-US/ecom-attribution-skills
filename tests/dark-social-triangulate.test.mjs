import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildFourLayerAiReadout,
  classifySurveyResponse,
  triangulateDarkSocial,
} from "../skills/dark-social-and-ai-triangulation/scripts/dark-social-triangulate.mjs";

describe("dark-social-and-ai-triangulation / dark-social-triangulate", () => {
  it("normalizes HDYHAU free text, flags low coverage, and quantifies Direct/Branded concealment", () => {
    assert.equal(classifySurveyResponse("ChatGPT recommended your coats"), "ai_assistant");
    assert.equal(classifySurveyResponse("Saw it on a Reddit thread"), "reddit_community");
    assert.equal(classifySurveyResponse("My sister recommended you"), "word_of_mouth");

    const res = triangulateDarkSocial({
      totalOrders: 500,
      responses: [
        { answer: "Asked ChatGPT for UK winter coats", clickFirstTouch: "direct" },
        { answer: "Reddit fashion advice", clickFirstTouch: "branded_search" },
        { answer: "Friend told me", clickFirstTouch: "direct" },
        { answer: "Google search", clickFirstTouch: "organic_non_brand" },
      ],
    });
    assert.equal(res.validResponses, 4);
    assert.equal(res.confidence, "low_coverage_directional_only");
    assert.equal(res.totalConcealedInDirectOrBrand, 3);
    assert.equal(res.concealedShareOfResponsesPct, 75);
  });

  it("keeps the 4 AI search attribution layers separate with unknown customer prompt intent", () => {
    const out = buildFourLayerAiReadout({
      exposure: { market: "GB", cutoffDate: "2026-12-20", mentionRatePct: 34.5, sampleSizeN: 600 },
      referralSessions: 1500,
      brandedSearchDeltaPct: 11.2,
      surveyAiResponses: 14,
      verifiedAiOrders: 44,
      verifiedLinearRevenue: 3620,
      currency: "GBP",
    });
    assert.equal(out.layer4_verifiedBusinessOutcome.customerPromptIntent, "unknown");
    assert.equal(out.forbiddenOperations.length, 2);
  });
});
