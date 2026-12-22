#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Dark Social & AI Search Blind-Spot Triangulator (zero dependencies).
 * Implements:
 * - Free-text HDYHAU ("How Did You Hear About Us") normalization into canonical discovery buckets
 * - Response-rate & sample-size reliability gating (never extrapolating tiny samples linearly)
 * - Direct / Branded-search concealment gap quantification against click attribution
 * - 4-Layer AI search attribution summary with strict anti-fabrication guardrails
 */

const BUCKET_RULES = [
  ["ai_assistant", /\b(?:chatgpt|chat\s*gpt|openai|perplexity|claude|gemini|copilot|ai\s+(?:search|chat|recommended|assistant))\b/i],
  ["reddit_community", /\b(?:reddit|subreddit|forum|mumsnet|discord|facebook\s+group|whatsapp\s+group)\b/i],
  ["word_of_mouth", /\b(?:friend|sister|bridesmaid|colleague|coworker|mom|mum|word\s+of\s+mouth|recommended\s+by)\b/i],
  ["podcast", /\b(?:podcast|spotify\s+show|apple\s+podcasts?)\b/i],
  ["tiktok_organic", /\b(?:tiktok|tik\s*tok)\b/i],
  ["instagram_organic", /\b(?:instagram|insta|\big\b|reels?)\b/i],
  ["youtube_organic", /\b(?:youtube|yt\s+review|youtuber)\b/i],
  ["google_search", /\b(?:google|search\s+engine|googled)\b/i],
  ["paid_ad", /\b(?:ad|sponsored|commercial|meta\s+ad|facebook\s+ad)\b/i],
];

const CONCEALED_CLICK_CHANNELS = new Set(["direct", "branded_search", "organic_brand", "unknown", "none"]);

export function classifySurveyResponse(text) {
  const s = String(text ?? "").trim();
  if (!s) return "unanswered";
  for (const [bucket, re] of BUCKET_RULES) {
    if (re.test(s)) return bucket;
  }
  return "other";
}

/**
 * Triangulate post-purchase self-reported survey answers against click-based first touch.
 */
export function triangulateDarkSocial({
  totalOrders = 0,
  responses = [],
  minResponseRate = 0.1,
  minResponses = 30,
}) {
  const counts = {};
  const concealedByBucket = {};
  let validResponses = 0;
  let totalConcealedInDirectOrBrand = 0;

  for (const r of responses) {
    const bucket = classifySurveyResponse(r.answer);
    if (bucket === "unanswered") continue;
    validResponses++;
    counts[bucket] = (counts[bucket] ?? 0) + 1;

    const clickCh = String(r.clickFirstTouch ?? "unknown").toLowerCase();
    const isDarkOrAi =
      bucket === "ai_assistant" ||
      bucket === "reddit_community" ||
      bucket === "word_of_mouth" ||
      bucket === "podcast" ||
      bucket === "tiktok_organic" ||
      bucket === "instagram_organic" ||
      bucket === "youtube_organic";

    if (isDarkOrAi && CONCEALED_CLICK_CHANNELS.has(clickCh)) {
      totalConcealedInDirectOrBrand++;
      concealedByBucket[bucket] = (concealedByBucket[bucket] ?? 0) + 1;
    }
  }

  const responseRate = totalOrders > 0 ? Math.round((validResponses / totalOrders) * 1000) / 1000 : null;
  const lowCoverage =
    validResponses < minResponses || (responseRate != null && responseRate < minResponseRate);

  const breakdown = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([bucket, count]) => ({
      bucket,
      responses: count,
      shareOfSurveyPct: validResponses > 0 ? Math.round((count / validResponses) * 1000) / 10 : 0,
      concealedInDirectOrBrand: concealedByBucket[bucket] ?? 0,
    }));

  return {
    totalOrders,
    validResponses,
    responseRate,
    confidence: lowCoverage ? "low_coverage_directional_only" : "directional_triangulated",
    totalConcealedInDirectOrBrand,
    concealedShareOfResponsesPct:
      validResponses > 0 ? Math.round((totalConcealedInDirectOrBrand / validResponses) * 1000) / 10 : 0,
    breakdown,
    antiFabricationNote:
      "Self-reported survey shares quantify Dark Social & AI concealment directionally; never apply arbitrary halo multipliers to fabricate revenue.",
  };
}

/** Package 4-layer AI search attribution without cross-scope division or invented multipliers. */
export function buildFourLayerAiReadout({
  exposure = {},
  referralSessions = 0,
  brandedSearchDeltaPct = null,
  surveyAiResponses = 0,
  verifiedAiOrders = 0,
  verifiedLinearRevenue = 0,
  currency = "GBP",
}) {
  return {
    layer1_exposure: {
      market: exposure.market ?? "GB",
      cutoffDate: exposure.cutoffDate ?? null,
      mentionRatePct: exposure.mentionRatePct ?? null,
      sampleSizeN: exposure.sampleSizeN ?? 0,
      caveat: "Exposure measures AI visibility only — rising visibility does not prove rising revenue.",
    },
    layer2_immediateReferralSessions: {
      sessions: referralSessions,
      scope: "lower_bound_recognizable_ai_referrers",
    },
    layer3_delayedAndSelfReportedCorrelation: {
      brandedSearchDeltaPct,
      postPurchaseAiSurveyResponses: surveyAiResponses,
      caveat: "Correlational indicator only — do not multiply into causal revenue.",
    },
    layer4_verifiedBusinessOutcome: {
      ordersWithAiVisit: verifiedAiOrders,
      linearAttributedRevenue: verifiedLinearRevenue,
      currency,
      customerPromptIntent: "unknown",
    },
    forbiddenOperations: [
      "Do not divide Layer 4 orders by Layer 2 sessions to invent an AI conversion rate.",
      "Do not apply arbitrary halo multipliers (e.g., 4x hidden orders or +40 visits/mo).",
    ],
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node dark-social-triangulate.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const ds = snap.darkSocial ?? snap;
  const survey = triangulateDarkSocial(ds);
  const aiCount = survey.breakdown.find((b) => b.bucket === "ai_assistant")?.responses ?? 0;
  const fourLayer = ds.aiFourLayer
    ? buildFourLayerAiReadout({ ...ds.aiFourLayer, surveyAiResponses: aiCount })
    : null;
  console.log(JSON.stringify({ survey, fourLayer }, null, 2));
}
