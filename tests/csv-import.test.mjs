import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildReconciliationFromCsv,
  parseAmount,
  parseCsv,
  readMetaAds,
  readShopifyOrders,
} from "../skills/attribution-reconciliation/scripts/csv-import.mjs";

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const ORDERS = path("examples/synthetic-shopify-orders.csv");
const META = path("examples/synthetic-meta-ads.csv");
const SNAPSHOT = path("examples/synthetic-attribution-snapshot.json");
const SCRIPT = path("skills/attribution-reconciliation/scripts/reconcile-attribution.mjs");
const shopifyCsv = readFileSync(ORDERS, "utf8");
const metaCsv = readFileSync(META, "utf8");
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

describe("attribution-reconciliation / csv-import", () => {
  it("parses BOMs, CRLF, quoted commas, escaped quotes, line breaks and other delimiters", () => {
    const { headers, rows } = parseCsv('\uFEFFa,b\r\n"x, ""y""","line 1\nline 2"\r\n\r\n1,2');
    assert.deepEqual(headers, ["a", "b"]);
    assert.deepEqual(rows.map((r) => r.values), [['x, "y"', "line 1\nline 2"], ["1", "2"]]);
    assert.deepEqual(rows.map((r) => r.line), [2, 5]);
    assert.deepEqual(parseCsv('"a,b,c";d\n1;2').headers, ["a,b,c", "d"]);
    assert.throws(() => parseCsv('a\n"open'), /unclosed quote/);
    assert.throws(() => parseCsv(""), /empty/);
  });

  it("reads common amounts and rejects ambiguous ones", () => {
    assert.equal(parseAmount("$1,234.50"), 1234.5);
    assert.equal(parseAmount("1,234"), 1234);
    assert.equal(parseAmount(""), 0);
    for (const bad of ["1.234,50", "12,50", "1,23", "n/a"]) assert.throws(() => parseAmount(bad), /as a number/);
  });

  it("counts multi-item orders once and nets refunds, cancellations and unpaid orders", () => {
    const res = readShopifyOrders(shopifyCsv, { from: "2026-12-01", to: "2026-12-07" });
    assert.equal(res.orders, 4);
    assert.equal(res.netRevenue, 500);
    assert.equal(res.refunds, 50);
    assert.deepEqual(res.excluded, { outsidePeriod: 1, cancelled: 1, unpaid: 1 });
  });

  it("skips the Meta summary row so totals aren't doubled", () => {
    const res = readMetaAds(metaCsv);
    assert.equal(res.revenue, 420);
    assert.equal(res.orders, 3);
    assert.equal(res.summaryRowsSkipped, 1);
    assert.equal(res.currency, "USD");
  });

  it("uses the Meta dates by default and warns when chosen dates differ", () => {
    const auto = buildReconciliationFromCsv({ shopifyCsv, metaCsv });
    assert.deepEqual(auto.importSummary.period, { from: "2026-12-01", to: "2026-12-07" });
    assert.deepEqual(auto.importSummary.warnings, []);
    const manual = buildReconciliationFromCsv({ shopifyCsv, metaCsv, to: "2026-12-08" });
    assert.equal(manual.data.sourceOfTruth.orders, 5);
    assert.match(manual.importSummary.warnings[0], /^period_mismatch/);
  });

  it("stops on unknown columns, mismatched currencies, unreadable dates and empty periods", () => {
    const localized = metaCsv.replace("Purchases conversion value", "购物转化价值");
    assert.throws(() => readMetaAds(localized), /--meta-revenue-column.*购物转化价值/);
    assert.equal(readMetaAds(localized, { revenueColumn: "购物转化价值" }).revenue, 420);
    assert.throws(
      () => buildReconciliationFromCsv({ shopifyCsv, metaCsv: metaCsv.replace("(USD)", "(EUR)") }),
      /Currencies don't match/,
    );
    assert.throws(() => readShopifyOrders(shopifyCsv.replace("2026-12-01 09", "12/1/2026 09")), /as a date/);
    assert.throws(() => readShopifyOrders(shopifyCsv, { from: "2027-01-01" }), /no paid orders/);
    assert.throws(() => readShopifyOrders(shopifyCsv.replace("#1003,c@example.com,paid,USD", "#1003,c@example.com,paid,EUR")), /more than one currency/);
  });

  it("warns when refund data is missing", () => {
    const { data, importSummary } = buildReconciliationFromCsv({
      shopifyCsv: shopifyCsv.replace("Refunded Amount", "Other"),
      metaCsv,
    });
    assert.equal(data.sourceOfTruth.basis, "gross_before_refund");
    assert.match(importSummary.warnings.join(), /refunds_unknown/);
  });

  it("runs from the command line without printing customer data", () => {
    const res = run("--shopify", ORDERS, "--meta", META, "--ad-total", "Google Ads=280:2");
    assert.equal(res.status, 0, res.stderr);
    const claims = JSON.parse(res.stdout).reconciliation.adPlatformClaimSum;
    assert.equal(claims.revenue, 700);
    assert.equal(claims.overClaimRatioVsTruth, 1.4);
    assert.doesNotMatch(res.stdout, /@example\.com|#100/);
  });

  it("keeps JSON input working and explains incomplete commands", () => {
    const json = run(SNAPSHOT);
    assert.equal(json.status, 0, json.stderr);
    assert.equal(JSON.parse(json.stdout).reconciliation.adPlatformClaimSum.revenue, 141500);
    for (const args of [[], ["--shopify", ORDERS], ["--shopify", ORDERS, "--meta", META, "--ad-total", "Google"]]) {
      const res = run(...args);
      assert.equal(res.status, 1);
      assert.match(res.stderr, /Usage:|--ad-total/);
      assert.doesNotMatch(res.stderr, /\n\s+at /);
    }
  });
});
