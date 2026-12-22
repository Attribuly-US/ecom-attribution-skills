#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { buildReconciliationFromCsv, parseAmount } from "./csv-import.mjs";

/**
 * Multi-Platform Attribution Reconciliation & 6-Model MTA Scorer (zero dependencies).
 * Implements:
 * - Source-of-truth ledger vs platform/analytics delta & tolerance-band reconciliation
 * - Platform over-claim inflation ratio (never sums ad platforms into store revenue)
 * - 6-model MTA scoring on ordered journeys: first_touch, last_touch, last_non_direct,
 *   linear, time_decay (configurable half-life), and position_based (40/20/40)
 * - Channel role classification (introducer vs balanced vs closer) from First/Last divergence
 */

const round2 = (n) => Math.round(n * 100) / 100;

export function reconcileSources({ sourceOfTruth, reportedSources = [] }) {
  const truthRev = Number(sourceOfTruth?.netRevenue ?? 0);
  const truthOrders = Number(sourceOfTruth?.orders ?? 0);
  const currency = sourceOfTruth?.currency ?? "GBP";

  const rows = [];
  let adPlatformSumRevenue = 0;
  let adPlatformSumOrders = 0;

  for (const src of reportedSources) {
    const rev = Number(src.revenue ?? 0);
    const ord = Number(src.orders ?? 0);
    const tolPct = Number(src.tolerancePct ?? 0.05);
    const deltaRev = round2(rev - truthRev);
    const deltaPct = truthRev > 0 ? round2((deltaRev / truthRev) * 100) : null;
    const withinTolerance =
      src.kind === "ad_platform"
        ? null
        : truthRev > 0
          ? Math.abs(rev - truthRev) / truthRev <= tolPct
          : rev === 0;

    if (src.kind === "ad_platform") {
      adPlatformSumRevenue += rev;
      adPlatformSumOrders += ord;
    }

    rows.push({
      name: src.name,
      kind: src.kind ?? "analytics",
      reportedOrders: ord,
      reportedRevenue: round2(rev),
      deltaOrders: ord - truthOrders,
      deltaRevenue: deltaRev,
      deltaPct,
      tolerancePct: src.kind === "ad_platform" ? null : round2(tolPct * 100),
      status:
        src.kind === "ad_platform"
          ? "platform_claim_not_additive"
          : withinTolerance
            ? "within_tolerance"
            : "investigate_outside_tolerance",
    });
  }

  const platformInflationRatio =
    truthRev > 0 && adPlatformSumRevenue > 0 ? round2(adPlatformSumRevenue / truthRev) : null;

  return {
    sourceOfTruth: {
      name: sourceOfTruth?.name ?? "store_ledger",
      currency,
      basis: sourceOfTruth?.basis ?? "net_after_refund",
      orders: truthOrders,
      netRevenue: round2(truthRev),
    },
    reconciliationRows: rows,
    adPlatformClaimSum: {
      orders: adPlatformSumOrders,
      revenue: round2(adPlatformSumRevenue),
      overClaimRatioVsTruth: platformInflationRatio,
      overClaimDetected: platformInflationRatio != null && platformInflationRatio > 1.05,
      note: "Ad-platform claims overlap across click/view windows and must never be summed to represent store revenue.",
    },
  };
}

/**
 * Score ordered customer journeys across 6 attribution models and diagnose introducer vs closer roles.
 */
export function compareAttributionModels(journeys = [], { halfLifeDays = 7 } = {}) {
  const models = [
    "first_touch",
    "last_touch",
    "last_non_direct",
    "linear",
    "time_decay",
    "position_based",
  ];
  const byModel = Object.fromEntries(models.map((m) => [m, {}]));
  const add = (model, channel, amount) => {
    byModel[model][channel] = (byModel[model][channel] ?? 0) + amount;
  };

  let totalRevenue = 0;

  for (const j of journeys) {
    const rev = Number(j.netRevenue ?? 0);
    if (!Number.isFinite(rev) || rev <= 0) continue;
    const touches = Array.isArray(j.touches) ? j.touches.filter((t) => t?.channel) : [];
    if (!touches.length) continue;
    totalRevenue += rev;

    const first = touches[0].channel;
    const last = touches.at(-1).channel;
    const nonDirect = [...touches].reverse().find((t) => String(t.channel).toLowerCase() !== "direct");
    const lastNonDirect = nonDirect ? nonDirect.channel : last;

    add("first_touch", first, rev);
    add("last_touch", last, rev);
    add("last_non_direct", lastNonDirect, rev);

    // Linear
    const share = rev / touches.length;
    for (const t of touches) add("linear", t.channel, share);

    // Time-decay (exponential decay by daysBeforeOrder)
    const decayWeights = touches.map((t, idx) => {
      const daysBefore =
        typeof t.daysBeforeOrder === "number" && t.daysBeforeOrder >= 0
          ? t.daysBeforeOrder
          : (touches.length - 1 - idx) * 2;
      return 0.5 ** (daysBefore / halfLifeDays);
    });
    const decaySum = decayWeights.reduce((s, w) => s + w, 0);
    touches.forEach((t, idx) => add("time_decay", t.channel, rev * (decayWeights[idx] / decaySum)));

    // Position-based (U-shaped 40 / 20 / 40)
    if (touches.length === 1) {
      add("position_based", first, rev);
    } else if (touches.length === 2) {
      add("position_based", first, rev * 0.5);
      add("position_based", last, rev * 0.5);
    } else {
      add("position_based", first, rev * 0.4);
      add("position_based", last, rev * 0.4);
      const midShare = (rev * 0.2) / (touches.length - 2);
      for (let i = 1; i < touches.length - 1; i++) add("position_based", touches[i].channel, midShare);
    }
  }

  // Round all model totals & classify channel roles from first_touch vs last_touch divergence
  const allChannels = new Set();
  for (const m of models) {
    for (const [ch, val] of Object.entries(byModel[m])) {
      byModel[m][ch] = round2(val);
      allChannels.add(ch);
    }
  }

  const channelRoles = [...allChannels].sort().map((channel) => {
    const ft = byModel.first_touch[channel] ?? 0;
    const lt = byModel.last_touch[channel] ?? 0;
    const lin = byModel.linear[channel] ?? 0;
    const ratio = lt > 0 ? round2(ft / lt) : ft > 0 ? Infinity : 1;
    let role = "balanced";
    if (ratio >= 1.35) role = "introducer_demand_creator";
    else if (ratio <= 0.7) role = "closer_demand_harvester";
    return {
      channel,
      firstTouch: ft,
      linear: lin,
      lastTouch: lt,
      firstToLastRatio: Number.isFinite(ratio) ? ratio : "inf",
      role,
    };
  });

  return {
    journeysAnalyzed: journeys.length,
    totalNetRevenue: round2(totalRevenue),
    byModel,
    channelRoles,
  };
}

const USAGE = `Usage:
  node reconcile-attribution.mjs <snapshot.json>
  node reconcile-attribution.mjs --shopify <orders.csv> --meta <report.csv> [options]

Options:
  --from <YYYY-MM-DD>            First order date to include (default: from the Meta report)
  --to <YYYY-MM-DD>              Last order date to include (default: from the Meta report)
  --ad-total <name=revenue:orders>  Add another ad platform, e.g. "Google Ads=64000:610" (repeatable)
  --meta-revenue-column <name>   Purchase value column, if it isn't recognized
  --meta-orders-column <name>    Purchases column, if it isn't recognized
  --help                         Show this message`;

/** Read a text file, including the UTF-16 files some ad platforms export. */
function readText(file) {
  const buf = readFileSync(file);
  return buf[0] === 0xff && buf[1] === 0xfe ? buf.toString("utf16le") : buf.toString("utf8");
}

function parseAdTotal(text) {
  const match = /^([^=]+)=([^:]+):([^:]+)$/.exec(text);
  if (!match) throw new Error(`Can't read --ad-total "${text}". Use name=revenue:orders, e.g. "Google Ads=64000:610".`);
  return {
    name: match[1].trim(),
    revenue: parseAmount(match[2], "--ad-total revenue"),
    orders: parseAmount(match[3], "--ad-total orders"),
  };
}

function main() {
  const { values: opt, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      shopify: { type: "string" },
      meta: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
      "ad-total": { type: "string", multiple: true },
      "meta-revenue-column": { type: "string" },
      "meta-orders-column": { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (opt.help) {
    console.log(USAGE);
    return;
  }

  const csvMode = Object.keys(opt).length > 0;
  if (csvMode ? !opt.shopify || !opt.meta || positionals.length > 0 : positionals.length !== 1) {
    throw new Error(USAGE);
  }

  let output;
  if (csvMode) {
    const { data, importSummary } = buildReconciliationFromCsv({
      shopifyCsv: readText(opt.shopify),
      metaCsv: readText(opt.meta),
      from: opt.from,
      to: opt.to,
      metaRevenueColumn: opt["meta-revenue-column"],
      metaOrdersColumn: opt["meta-orders-column"],
      adTotals: (opt["ad-total"] ?? []).map(parseAdTotal),
    });
    output = { importSummary, reconciliation: reconcileSources(data) };
  } else {
    const snap = JSON.parse(readText(positionals[0]));
    const data = snap.reconciliation ?? snap;
    output = {
      reconciliation: reconcileSources(data),
      modelComparison: compareAttributionModels(data.journeys ?? []),
    };
  }
  console.log(JSON.stringify(output, null, 2));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main();
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
