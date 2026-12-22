#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Matched-Control Difference-in-Differences (DiD) Uplift & Experiment Validity Gate (zero deps).
 * Implements:
 * - Gross -> Net-after-refund accounting
 * - Pre-period parallel-trend validation
 * - Matched-control DiD incremental revenue & relative lift %
 * - Peeking / short-window guard (default min 28 days), underpowered baseline check, confounder check
 */

const round2 = (n) => Math.round(n * 100) / 100;

function netOf(bucket) {
  const gross = Number(bucket?.grossRevenue ?? bucket?.revenue ?? 0);
  const refunds = bucket?.refunds != null ? Number(bucket.refunds) : null;
  return {
    gross,
    refunds,
    net: refunds != null ? round2(gross - refunds) : round2(gross),
    refundBasis: refunds != null ? "net_after_refund" : "pre_refund_provisional",
    orders: Number(bucket?.orders ?? 0),
  };
}

export function evaluateDidUplift({
  experimentName = "unnamed_experiment",
  elapsedDays = 0,
  minDurationDays = 28,
  minOrdersPerArm = 20,
  maxPreTrendDivergencePct = 10,
  confounders = [],
  preTrendCheck = null,
  treatmentPre,
  treatmentPost,
  controlPre,
  controlPost,
}) {
  const warnings = [];
  const tPre = netOf(treatmentPre);
  const tPost = netOf(treatmentPost);
  const cPre = netOf(controlPre);
  const cPost = netOf(controlPost);

  const refundBasis =
    tPre.refundBasis === "net_after_refund" &&
    tPost.refundBasis === "net_after_refund" &&
    cPre.refundBasis === "net_after_refund" &&
    cPost.refundBasis === "net_after_refund"
      ? "net_after_refund"
      : "pre_refund_provisional";

  if (refundBasis === "pre_refund_provisional") {
    warnings.push("refund_data_incomplete_provisional_gross");
  }
  if (elapsedDays < minDurationDays) {
    warnings.push(`too_early_peeking_guard (${elapsedDays}d < ${minDurationDays}d minimum)`);
  }
  if (
    tPre.orders < minOrdersPerArm ||
    tPost.orders < minOrdersPerArm ||
    cPre.orders < minOrdersPerArm ||
    cPost.orders < minOrdersPerArm
  ) {
    warnings.push(`underpowered_sample (< ${minOrdersPerArm} orders in at least one arm/period)`);
  }

  let parallelTrendDivergencePct = null;
  if (preTrendCheck) {
    const tEarly = Number(preTrendCheck.treatmentEarly ?? 0);
    const tLate = Number(preTrendCheck.treatmentLate ?? 0);
    const cEarly = Number(preTrendCheck.controlEarly ?? 0);
    const cLate = Number(preTrendCheck.controlLate ?? 0);
    if (tEarly > 0 && cEarly > 0) {
      const tGrowth = ((tLate - tEarly) / tEarly) * 100;
      const cGrowth = ((cLate - cEarly) / cEarly) * 100;
      parallelTrendDivergencePct = round2(Math.abs(tGrowth - cGrowth));
      if (parallelTrendDivergencePct > maxPreTrendDivergencePct) {
        warnings.push(
          `parallel_trends_warning (pre-period divergence ${parallelTrendDivergencePct}% > ${maxPreTrendDivergencePct}%)`,
        );
      }
    }
  }

  const activeConfounders = (confounders ?? []).filter(Boolean);
  if (activeConfounders.length > 0) {
    warnings.push(`confounded_review_required (${activeConfounders.join(", ")})`);
  }

  if (tPre.net <= 0 || cPre.net <= 0) {
    return {
      experimentName,
      status: "invalid_zero_baseline",
      refundBasis,
      warnings,
      incrementalLift: null,
      relativeLiftPct: null,
    };
  }

  const naiveTreatmentGrowthPct = round2(((tPost.net - tPre.net) / tPre.net) * 100);
  const controlGrowthRate = (cPost.net - cPre.net) / cPre.net;
  const controlGrowthPct = round2(controlGrowthRate * 100);
  const expectedTreatmentPost = round2(tPre.net * (1 + controlGrowthRate));
  const incrementalLift = round2(tPost.net - expectedTreatmentPost);
  const relativeLiftPct =
    expectedTreatmentPost > 0 ? round2((incrementalLift / expectedTreatmentPost) * 100) : null;

  let status = "valid_readout";
  if (elapsedDays < minDurationDays) status = "too_early_do_not_call";
  else if (activeConfounders.length > 0) status = "confounded_review_required";
  else if (parallelTrendDivergencePct != null && parallelTrendDivergencePct > maxPreTrendDivergencePct) {
    status = "parallel_trends_warning";
  } else if (warnings.some((w) => w.startsWith("underpowered_sample"))) {
    status = "underpowered_sample";
  }

  return {
    experimentName,
    status,
    elapsedDays,
    minDurationDays,
    refundBasis,
    treatmentPreNet: tPre.net,
    treatmentPostNet: tPost.net,
    controlPreNet: cPre.net,
    controlPostNet: cPost.net,
    naiveTreatmentGrowthPct,
    controlGrowthPct,
    expectedTreatmentPost,
    incrementalLift,
    relativeLiftPct,
    parallelTrendDivergencePct,
    warnings,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node uplift-did-check.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const experiments = snap.experiments ?? [snap];
  console.log(JSON.stringify(experiments.map(evaluateDidUplift), null, 2));
}
