/**
 * Build reconciliation input from a Shopify order export and a Meta Ads report (zero deps).
 * Pure functions with no file or network access, so they also run in a browser.
 * Unrecognized columns, numbers or dates throw an error rather than being guessed.
 */

const round2 = (n) => Math.round(n * 100) / 100;
const norm = (s) => String(s ?? "").trim().toLowerCase();

const ISO_DATE_RE = /^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/;
const UNPAID_STATUSES = new Set(["pending", "authorized", "voided", "expired", "unpaid"]);

const META_REVENUE_COLUMNS = ["Purchases conversion value", "Website purchases conversion value"];
const META_ORDER_COLUMNS = ["Purchases", "Website purchases"];
const META_NAME_COLUMNS = ["Campaign name", "Ad set name", "Ad name"];

/** Pick the delimiter that appears most often in the header line, ignoring quoted text. */
function detectDelimiter(text) {
  const counts = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "\r")) break;
    else if (!quoted && ch in counts) counts[ch]++;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

/** Parse CSV text, including quoted commas, escaped quotes and line breaks inside fields. */
export function parseCsv(input) {
  const text = String(input ?? "").replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(text);
  const records = [];
  let record = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let startLine = 1;

  const endRecord = () => {
    record.push(field);
    field = "";
    if (record.some((v) => v.trim() !== "")) records.push({ line: startLine, values: record });
    record = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\n") line++;
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === delimiter) {
      record.push(field);
      field = "";
    } else if (ch === "\n") {
      endRecord();
      startLine = line;
    } else if (ch !== "\r" || text[i + 1] !== "\n") {
      field += ch;
    }
  }
  if (quoted) throw new Error(`CSV has an unclosed quote in the record starting on line ${startLine}.`);
  endRecord();

  if (!records.length) throw new Error("CSV is empty.");
  return { headers: records[0].values.map((h) => h.trim()), rows: records.slice(1) };
}

/** Parse an amount such as 1234.5, "1,234.50" or "$1,234.50". Ambiguous formats throw. */
export function parseAmount(value, where = "value") {
  const raw = String(value ?? "").trim();
  if (raw === "" || raw === "-" || raw === "—") return 0;
  const cleaned = raw.replace(/[\s$£€¥]/g, "");
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(cleaned)) {
    throw new Error(`Can't read "${raw}" as a number (${where}). Use a format like 1234.56.`);
  }
  return Number(cleaned.replace(/,/g, ""));
}

function parseDate(value, where) {
  const match = ISO_DATE_RE.exec(String(value ?? "").trim());
  if (!match) {
    throw new Error(
      `Can't read "${value}" as a date (${where}). Use YYYY-MM-DD. Spreadsheet apps may change dates when saving a CSV, so try the original export.`,
    );
  }
  return match[1];
}

function columnIndex(headers, names) {
  for (const name of names) {
    const i = headers.findIndex((h) => norm(h) === norm(name));
    if (i >= 0) return i;
  }
  return -1;
}

function requireColumn(headers, names, file, hint = "") {
  const i = columnIndex(headers, names);
  if (i < 0) {
    throw new Error(
      `${file}: missing column ${names.map((n) => `"${n}"`).join(" or ")}.${hint ? ` ${hint}` : ""} Columns found: ${headers.join(", ")}`,
    );
  }
  return i;
}

/**
 * Total a Shopify order export. Net revenue = Total - Refunded Amount - Outstanding Balance,
 * so it includes tax and shipping. Multi-item orders span several rows and are counted once.
 */
export function readShopifyOrders(csvText, { from = null, to = null } = {}) {
  const { headers, rows } = parseCsv(csvText);
  const col = (name) => requireColumn(headers, [name], "Shopify export");
  const cName = col("Name");
  const cStatus = col("Financial Status");
  const cCreated = col("Created at");
  const cCurrency = col("Currency");
  const cTotal = col("Total");
  const cRefunded = columnIndex(headers, ["Refunded Amount"]);
  const cCancelled = columnIndex(headers, ["Cancelled at"]);
  const cOutstanding = columnIndex(headers, ["Outstanding Balance"]);

  const seen = new Set();
  const currencies = new Set();
  const excluded = { outsidePeriod: 0, cancelled: 0, unpaid: 0 };
  let orders = 0;
  let netRevenue = 0;
  let refunds = 0;
  let firstOrderDate = null;
  let lastOrderDate = null;

  for (const { line, values } of rows) {
    const name = String(values[cName] ?? "").trim();
    // Extra line items repeat the order name but leave order-level fields blank.
    if (!name || seen.has(name) || String(values[cTotal] ?? "").trim() === "") continue;
    seen.add(name);

    const at = `Shopify export, line ${line}`;
    const date = parseDate(values[cCreated], `${at}, Created at`);
    if ((from && date < from) || (to && date > to)) {
      excluded.outsidePeriod++;
      continue;
    }
    if (cCancelled >= 0 && String(values[cCancelled] ?? "").trim() !== "") {
      excluded.cancelled++;
      continue;
    }
    if (UNPAID_STATUSES.has(norm(values[cStatus]))) {
      excluded.unpaid++;
      continue;
    }

    const refunded = cRefunded >= 0 ? parseAmount(values[cRefunded], `${at}, Refunded Amount`) : 0;
    const outstanding = cOutstanding >= 0 ? parseAmount(values[cOutstanding], `${at}, Outstanding Balance`) : 0;
    orders++;
    refunds += refunded;
    netRevenue += parseAmount(values[cTotal], `${at}, Total`) - refunded - outstanding;
    currencies.add(String(values[cCurrency] ?? "").trim().toUpperCase());
    if (!firstOrderDate || date < firstOrderDate) firstOrderDate = date;
    if (!lastOrderDate || date > lastOrderDate) lastOrderDate = date;
  }

  if (!orders) throw new Error("Shopify export: no paid orders found for this period.");
  if (currencies.size > 1) {
    throw new Error(`Shopify export: found more than one currency (${[...currencies].join(", ")}). Export one at a time.`);
  }
  return {
    currency: [...currencies][0],
    orders,
    netRevenue: round2(netRevenue),
    refunds: round2(refunds),
    refundsIncluded: cRefunded >= 0,
    firstOrderDate,
    lastOrderDate,
    excluded,
  };
}

/** Total purchases and purchase value in a Meta Ads report, skipping its summary row. */
export function readMetaAds(csvText, { revenueColumn = null, ordersColumn = null } = {}) {
  const { headers, rows } = parseCsv(csvText);
  const cRevenue = requireColumn(
    headers,
    revenueColumn ? [revenueColumn] : META_REVENUE_COLUMNS,
    "Meta report",
    revenueColumn ? "" : "Add purchase value to the report, or name the column with --meta-revenue-column.",
  );
  const cOrders = requireColumn(
    headers,
    ordersColumn ? [ordersColumn] : META_ORDER_COLUMNS,
    "Meta report",
    ordersColumn ? "" : "Add purchases to the report, or name the column with --meta-orders-column.",
  );
  const nameColumns = META_NAME_COLUMNS.map((n) => columnIndex(headers, [n])).filter((i) => i >= 0);
  const cStart = columnIndex(headers, ["Reporting starts"]);
  const cEnd = columnIndex(headers, ["Reporting ends"]);
  const spendHeader = headers.find((h) => /^amount spent \([a-z]{3}\)$/i.test(h));

  let orders = 0;
  let revenue = 0;
  let rowsCounted = 0;
  let summaryRowsSkipped = 0;
  let from = null;
  let to = null;

  for (const { line, values } of rows) {
    if (nameColumns.length && nameColumns.every((i) => String(values[i] ?? "").trim() === "")) {
      summaryRowsSkipped++;
      continue;
    }
    const at = `Meta report, line ${line}`;
    revenue += parseAmount(values[cRevenue], `${at}, ${headers[cRevenue]}`);
    orders += parseAmount(values[cOrders], `${at}, ${headers[cOrders]}`);
    rowsCounted++;
    if (cStart >= 0 && cEnd >= 0) {
      const start = parseDate(values[cStart], `${at}, Reporting starts`);
      const end = parseDate(values[cEnd], `${at}, Reporting ends`);
      if (!from || start < from) from = start;
      if (!to || end > to) to = end;
    }
  }

  if (!rowsCounted) throw new Error("Meta report: no campaign rows found.");
  return {
    orders: round2(orders),
    revenue: round2(revenue),
    currency: spendHeader ? spendHeader.slice(-4, -1).toUpperCase() : null,
    from,
    to,
    rowsCounted,
    summaryRowsSkipped,
    revenueColumn: headers[cRevenue],
    ordersColumn: headers[cOrders],
    summaryRowDetection: nameColumns.length > 0,
  };
}

/**
 * Combine both exports into input for reconcileSources(). Without from/to, uses the dates in
 * the Meta report. adTotals adds platforms by hand: [{ name, revenue, orders }].
 */
export function buildReconciliationFromCsv({
  shopifyCsv,
  metaCsv,
  from = null,
  to = null,
  metaRevenueColumn = null,
  metaOrdersColumn = null,
  adTotals = [],
}) {
  if (from) from = parseDate(from, "from");
  if (to) to = parseDate(to, "to");
  const meta = readMetaAds(metaCsv, { revenueColumn: metaRevenueColumn, ordersColumn: metaOrdersColumn });
  const period = { from: from ?? meta.from, to: to ?? meta.to };
  if (period.from && period.to && period.from > period.to) {
    throw new Error(`The start date (${period.from}) is after the end date (${period.to}).`);
  }
  const shopify = readShopifyOrders(shopifyCsv, period);

  if (meta.currency && meta.currency !== shopify.currency) {
    throw new Error(
      `Currencies don't match: Shopify uses ${shopify.currency} and Meta uses ${meta.currency}. Convert one export first.`,
    );
  }

  const warnings = [];
  if (!meta.currency) warnings.push("meta_currency_unknown: check that Meta reports in the store currency.");
  if (!meta.from) warnings.push("meta_dates_unknown: check that both exports cover the same dates.");
  else if (meta.from !== period.from || meta.to !== period.to) {
    warnings.push(
      `period_mismatch: Meta covers ${meta.from} to ${meta.to}, but orders were filtered to ${period.from} to ${period.to}.`,
    );
  }
  if (!shopify.refundsIncluded) {
    warnings.push('refunds_unknown: the Shopify export has no "Refunded Amount" column, so revenue is before refunds.');
  }
  if (!meta.summaryRowDetection) {
    warnings.push("meta_summary_row_not_checked: no campaign, ad set or ad name column. Make sure there is no total row.");
  }

  return {
    data: {
      sourceOfTruth: {
        name: "Shopify orders",
        currency: shopify.currency,
        basis: shopify.refundsIncluded ? "net_after_refund" : "gross_before_refund",
        orders: shopify.orders,
        netRevenue: shopify.netRevenue,
      },
      reportedSources: [
        { name: "Meta Ads", kind: "ad_platform", orders: meta.orders, revenue: meta.revenue },
        ...adTotals.map((t) => ({ ...t, kind: "ad_platform" })),
      ],
    },
    importSummary: { period, shopify, meta, warnings },
  };
}
