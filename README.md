**English** | [简体中文](./README.zh-CN.md)

# Ecommerce Attribution Skills

Find out why Meta, Google Ads, GA4 and your store report different sales, and which numbers to trust. This repository contains five free AI skills, each with a Node.js script that checks the math on your own data.

Use them with Claude Code, Codex, Cursor or another AI agent, or run the scripts on their own. You don't need an API key or an Attribuly account.

Made by [Attribuly](https://attribuly.com/), a visitor identification and abandoned cart recovery platform for Shopify brands, with built-in marketing attribution.

## What you can find out

| Question | Skill |
| :--- | :--- |
| Why do my ad platforms claim more sales than my store made? | [`attribution-reconciliation`](./skills/attribution-reconciliation/SKILL.md) |
| Are my Meta pixel and Conversions API counting orders twice? | [`tracking-and-capi-audit`](./skills/tracking-and-capi-audit/SKILL.md) |
| Why do Stripe or PayPal show up as traffic sources? | [`referrer-and-journey-hygiene`](./skills/referrer-and-journey-hygiene/SKILL.md) |
| Did that change really increase sales, or was it the season? | [`incrementality-and-uplift`](./skills/incrementality-and-uplift/SKILL.md) |
| How many customers come from ChatGPT, Reddit or word of mouth? | [`dark-social-and-ai-triangulation`](./skills/dark-social-and-ai-triangulation/SKILL.md) |

## Example findings

> These come from the [sample data](./examples/synthetic-attribution-snapshot.json) in this repository, which describes a fictional UK store.

- **Ad platforms over-claimed.** Meta, Google and TikTok together claimed £141,500 in sales. The store made £100,000.
- **GA4 missed sales.** It reported 16.5% less revenue than the store, outside the 10% tolerance set for it.
- **Purchase events didn't match.** Only 2 of 3 browser purchase events had a matching server event. One was a duplicate caused by a page reload.
- **AI traffic was misfiled.** GA4 had assigned 1,420 sessions from ChatGPT to Referral.
- **Growth was overstated.** Sales on the changed pages rose 30%, but a comparable group rose 10% without the change. The estimated uplift was £2,000, or 18%.

## Quick start

You need [Node.js](https://nodejs.org/) 22 or later. There is nothing else to install.

```bash
git clone https://github.com/Attribuly-US/ecom-attribution-skills.git
cd ecom-attribution-skills
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs examples/synthetic-attribution-snapshot.json
```

The script prints its findings as JSON.

### Use the skills in Claude Code

```bash
claude plugin marketplace add Attribuly-US/ecom-attribution-skills
claude plugin install ecom-attribution-skills
```

Then ask a question in your own words:

```text
Meta says we made $58,000 last month, but Shopify shows much less. Help me find out why.
```

### Use the skills in Codex, Cursor and other agents

Copy the folders inside `skills/` to the location your agent reads:

| Agent | Folder |
| :--- | :--- |
| Codex | `~/.codex/skills/` |
| Cursor | `.cursor/skills/` in your project |
| Agents that support `.agents` | `.agents/skills/` in your project |

## Use your own data

The scripts don't connect to Shopify, Meta or GA4, so you first need to export your numbers.

### Compare Meta with Shopify using CSV files

1. In Shopify, export your orders as a CSV file.
2. In Meta Ads Manager, export a campaign report as a CSV file. Include purchases, purchase value and amount spent, and use the same time zone as your store.
3. Run:

   ```bash
   node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs --shopify orders.csv --meta meta-report.csv
   ```

The script uses the dates in the Meta report, so your Shopify export needs to cover them. To try it first, use the [sample orders](./examples/synthetic-shopify-orders.csv) and [sample Meta report](./examples/synthetic-meta-ads.csv).

| Option | Use it to |
| :--- | :--- |
| `--from 2026-12-01 --to 2026-12-07` | Choose the order dates yourself |
| `--ad-total "Google Ads=64000:610"` | Add another platform's revenue and orders. Repeat it for each platform |
| `--meta-revenue-column "Name"` | Name the purchase value column, for example if your report isn't in English |
| `--meta-orders-column "Name"` | Name the purchases column |

Store revenue is the order total minus refunds and any unpaid balance, so it includes tax and shipping. Canceled and unpaid orders are left out. Check `warnings` in the output before using the result.

### Compare any sources using JSON

Use JSON to include GA4, a finance system or another store platform. Save this as `my-store.json` and replace the values:

```json
{
  "reconciliation": {
    "sourceOfTruth": {
      "name": "Shopify",
      "currency": "USD",
      "orders": 1000,
      "netRevenue": 100000
    },
    "reportedSources": [
      { "name": "GA4", "kind": "analytics", "orders": 840, "revenue": 83500, "tolerancePct": 0.1 },
      { "name": "Meta Ads", "kind": "ad_platform", "orders": 540, "revenue": 58000 },
      { "name": "Google Ads", "kind": "ad_platform", "orders": 610, "revenue": 64000 }
    ]
  }
}
```

Then run:

```bash
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs my-store.json
```

Use the same dates, time zone and currency for every source. The script doesn't convert currencies.

### Data for each check

The [sample file](./examples/synthetic-attribution-snapshot.json) shows every section in full. Include only the sections you need.

| Check | Section | What to collect |
| :--- | :--- | :--- |
| Reconcile reports | `reconciliation` | Net store revenue and orders, plus totals from each ad platform and GA4. Add customer journeys to compare attribution models |
| Audit tracking | `trackingAudit` | Purchase events from the browser and the server, each with an order ID, event ID, currency and value |
| Clean up journeys | `hygiene` | Your domains, customer journeys with referrers and landing pages, and campaign URLs |
| Measure uplift | `experiments` | Revenue, refunds and orders before and after the change, for both the changed group and a comparison group |
| Find hidden sources | `darkSocial` | Answers to "How did you hear about us?" and the first click recorded for each order |

## How to read the results

| Result | Meaning |
| :--- | :--- |
| `overClaimRatioVsTruth` | Total revenue claimed by ad platforms ÷ store revenue. Above 1.05 is flagged as over-claiming |
| `investigate_outside_tolerance` | A non-ad source differs from the store by more than its tolerance (5% by default) |
| `dedupMatchRate` | Share of browser purchase events with a matching server event. Aim for at least 0.9. Below 0.8 is flagged as critical |
| `browserEventsMissingId`, `serverEventsMissingId` | Purchase events with no event ID. Any above 0 is flagged as critical, because the ad platform can't match them by ID |
| `serverRecoveryCount` | Purchase events recorded only by the server |
| `too_early_do_not_call` | The test has run for less than 28 days, the default minimum |
| `low_coverage_directional_only` | There are fewer than 30 survey answers, or under 10% of orders have one |

## Data and privacy

- The scripts run on your computer, read the files you give them and make no network requests.
- Shopify order exports contain customer details. The CSV import reads only the order fields it needs and prints totals, not customer data. If you use an AI agent, ask it to **run the script instead of opening the file**.
- If you use an AI agent, the data it reads may be sent to its model provider. Check that provider's policy first.
- For the other checks, remove names, email addresses and phone numbers from your files first. They aren't needed.

## Limitations

- **Attribution shows credit, not cause.** Use a controlled test to find out whether marketing created extra sales.
- **The uplift check is an estimate.** It doesn't calculate statistical significance or a confidence interval, and it depends on choosing a comparable group.
- **Survey answers are only a guide.** Customers may forget or simplify how they found you.

## FAQ

### Why don't Meta and Shopify sales match?

They count differently. Meta can credit itself for a purchase made after someone clicked or only viewed an ad, while Shopify may credit another channel for the same order. Different time zones, refunds, missing events and duplicate events add to the gap. Start with `attribution-reconciliation`, then use `tracking-and-capi-audit` if the gap looks too large.

### Can I add up sales from Meta, Google and TikTok?

No. Several platforms can claim the same order, so the total can exceed what your store sold. Use your store's net revenue as the reference.

### What causes duplicate Meta purchase events?

Meta needs a way to recognize that a browser event and a server event are the same purchase, usually a matching event name and `event_id`. If the IDs differ or are missing, one order may be counted twice. Reloading the thank-you page can also send the event again.

### Which attribution model should I use?

No single model is right for every decision. The reconciliation script compares six: first touch, last touch, last non-direct, linear, time decay and position-based. A channel that does well on first touch but poorly on last touch may be introducing customers that other channels convert.

### Does this only work with Shopify?

No. CSV import supports Shopify order exports, but the scripts work with data from any store platform in the JSON format.

## Go further with Attribuly

These scripts check data you export yourself. If you want attribution tracked continuously, [Attribuly Attribution](https://attribuly.com/product/attribution/) follows customer journeys across channels for Shopify and WooCommerce stores.

| Repository | Use it to | Attribuly account |
| :--- | :--- | :--- |
| [`ecommerce-dtc-skills`](https://github.com/Attribuly-US/ecommerce-dtc-skills) | Analyze live Attribuly data with an AI agent | Enterprise plan or 7-day trial |
| [`ecom-seo-geo-skills`](https://github.com/Attribuly-US/ecom-seo-geo-skills) | Audit ecommerce SEO and track AI search visibility | Not needed |
| [`attribuly-setup`](https://github.com/Attribuly-US/attribuly-setup) | Set up Attribuly with help from an AI assistant | Required |

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/Attribuly-US/ecom-attribution-skills/issues), and leave out any real store or customer data. Before sending a pull request, run the tests:

```bash
npm test
```

## License

[MIT](./LICENSE)
