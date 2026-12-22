[English](./README.md) | **简体中文**

# 电商归因分析 Skills

Meta、Google Ads、GA4 和店铺后台的销售额为什么对不上？该信哪个数字？本仓库提供五个免费的 AI skills，每个都附带一个 Node.js 脚本，用你自己的数据核对结果。

可在 Claude Code、Codex、Cursor 等 AI agent 中使用，也可以单独运行脚本。不需要 API key，也不需要 Attribuly 账号。

由 [Attribuly](https://attribuly.com/) 开发。Attribuly 是面向 Shopify 品牌的访客识别与弃购挽回平台，并内置营销归因功能。

## 能回答什么问题

| 问题 | Skill |
| :--- | :--- |
| 广告平台报的销售额加起来，为什么比店铺实际卖的还多？ | [`attribution-reconciliation`](./skills/attribution-reconciliation/SKILL.md) |
| Meta Pixel 和 Conversions API 有没有重复计算订单？ | [`tracking-and-capi-audit`](./skills/tracking-and-capi-audit/SKILL.md) |
| Stripe 或 PayPal 为什么会出现在流量来源里？ | [`referrer-and-journey-hygiene`](./skills/referrer-and-journey-hygiene/SKILL.md) |
| 这次改动真的带来了增长，还是只是赶上旺季？ | [`incrementality-and-uplift`](./skills/incrementality-and-uplift/SKILL.md) |
| 有多少客户来自 ChatGPT、Reddit 或朋友推荐？ | [`dark-social-and-ai-triangulation`](./skills/dark-social-and-ai-triangulation/SKILL.md) |

## 结果示例

> 以下结果来自仓库自带的[示例数据](./examples/synthetic-attribution-snapshot.json)，数据描述的是一家虚构的英国店铺。

- **广告平台多报了销售额。** Meta、Google 和 TikTok 合计声称带来 £141,500，而店铺实际只卖了 £100,000。
- **GA4 漏记了销售额。** 它比店铺少 16.5%，超出了为它设定的 10% 容差。
- **购买事件对不上。** 3 个浏览器购买事件中，只有 2 个能匹配到服务端事件，另有 1 次是刷新页面造成的重复。
- **AI 流量被分错渠道。** GA4 把 ChatGPT 带来的 1,420 次会话归到了 Referral。
- **增长被高估。** 改动过的页面销售额上涨 30%，但没有改动的对照组也涨了 10%。估算的增量是 £2,000，即 18%。

## 快速开始

需要 [Node.js](https://nodejs.org/) 22 或以上版本，不用安装其他依赖。

```bash
git clone https://github.com/Attribuly-US/ecom-attribution-skills.git
cd ecom-attribution-skills
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs examples/synthetic-attribution-snapshot.json
```

脚本会以 JSON 格式输出结果。

### 在 Claude Code 中使用

```bash
claude plugin marketplace add Attribuly-US/ecom-attribution-skills
claude plugin install ecom-attribution-skills
```

然后直接用自己的话提问：

```text
Meta 显示我们上个月卖了 $58,000，但 Shopify 里少很多，帮我查一下原因。
```

### 在 Codex、Cursor 和其他 agent 中使用

把 `skills/` 里的文件夹复制到 agent 会读取的位置：

| Agent | 文件夹 |
| :--- | :--- |
| Codex | `~/.codex/skills/` |
| Cursor | 项目中的 `.cursor/skills/` |
| 支持 `.agents` 的 agent | 项目中的 `.agents/skills/` |

## 使用自己的数据

脚本不会连接 Shopify、Meta 或 GA4，所以需要先导出数据。

### 用 CSV 对比 Meta 和 Shopify

1. 在 Shopify 后台把订单导出为 CSV 文件。
2. 在 Meta 广告管理工具中把广告系列报表导出为 CSV 文件，需包含购买次数、购买价值和花费金额，时区与店铺保持一致。
3. 运行：

   ```bash
   node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs --shopify orders.csv --meta meta-report.csv
   ```

脚本默认使用 Meta 报表中的日期范围，所以 Shopify 导出的订单要覆盖这段时间。想先试一下，可以用[示例订单](./examples/synthetic-shopify-orders.csv)和[示例 Meta 报表](./examples/synthetic-meta-ads.csv)。

| 选项 | 用途 |
| :--- | :--- |
| `--from 2026-12-01 --to 2026-12-07` | 自己指定订单日期 |
| `--ad-total "Google Ads=64000:610"` | 加入其他平台的收入和订单数，有几个平台就写几次 |
| `--meta-revenue-column "列名"` | 指定购买价值所在的列，例如报表是中文时 |
| `--meta-orders-column "列名"` | 指定购买次数所在的列 |

店铺收入按订单总额减去退款和未付余额计算，因此包含税费和运费。已取消和未付款的订单不计入。使用结果前，请先查看输出中的 `warnings`。

### 用 JSON 对比任意来源

如需加入 GA4、财务系统或其他电商平台，请使用 JSON。把以下内容保存为 `my-store.json`，并换成自己的数字：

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

然后运行：

```bash
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs my-store.json
```

所有来源都要使用相同的日期范围、时区和币种。脚本不会换算汇率。

### 各项检查需要的数据

完整格式见[示例文件](./examples/synthetic-attribution-snapshot.json)，只需填写你要用的部分。

| 检查 | 对应部分 | 需要准备 |
| :--- | :--- | :--- |
| 核对报告 | `reconciliation` | 店铺净收入和订单数，以及各广告平台和 GA4 的总数。如需对比归因模型，再加上用户旅程 |
| 审查追踪 | `trackingAudit` | 浏览器端和服务端的购买事件，包含订单 ID、事件 ID、币种和金额 |
| 清理用户旅程 | `hygiene` | 自有域名、带来源和落地页的用户旅程，以及广告链接 |
| 衡量增量 | `experiments` | 改动组和对照组在改动前后的收入、退款和订单数 |
| 找出隐藏来源 | `darkSocial` | "你是从哪里知道我们的？"问卷答案，以及每笔订单记录的首次点击来源 |

## 怎么看结果

| 结果 | 含义 |
| :--- | :--- |
| `overClaimRatioVsTruth` | 广告平台声称的总收入 ÷ 店铺收入，高于 1.05 会标为多报 |
| `investigate_outside_tolerance` | 非广告来源与店铺的差异超出容差（默认 5%） |
| `dedupMatchRate` | 能匹配到服务端事件的浏览器购买事件占比。建议不低于 0.9，低于 0.8 会标为严重问题 |
| `browserEventsMissingId`、`serverEventsMissingId` | 缺少事件 ID 的购买事件数。只要大于 0 就会标为严重问题，因为广告平台无法靠 ID 匹配这些事件 |
| `serverRecoveryCount` | 只有服务端记录到的购买事件数 |
| `too_early_do_not_call` | 测试时间不足 28 天（默认下限），还不能下结论 |
| `low_coverage_directional_only` | 问卷答案少于 30 份，或不足订单数的 10%，仅供参考 |

## 数据与隐私

- 脚本在你的电脑上运行，只读取你指定的文件，不会发起网络请求。
- Shopify 订单导出文件包含客户信息。CSV 导入只使用所需的订单字段，输出的是汇总数字，不含客户数据。如果使用 AI agent，请让它**直接运行脚本，不要打开文件**。
- 如果使用 AI agent，它读取的数据可能会发送给模型提供商，请先查看对方的数据政策。
- 使用其他检查前，请先从文件中删除姓名、邮箱和电话，这些检查用不到它们。

## 局限

- **归因只分配功劳，不能证明因果。** 想知道营销是否带来了额外销售，需要做对照测试。
- **增量结果是估算值。** 脚本不计算统计显著性和置信区间，结果是否可靠，取决于对照组是否真的可比。
- **问卷答案仅供参考。** 客户可能记错，或只说了其中一个来源。

## 常见问题

### Meta 和 Shopify 的销售额为什么对不上？

因为两边的统计方式不同。用户点击广告，或只是看过广告后购买，Meta 都可能算作自己的功劳，而 Shopify 可能把同一笔订单归给别的渠道。时区、退款、漏记和重复事件也会拉大差距。建议先用 `attribution-reconciliation`，如果差距过大，再用 `tracking-and-capi-audit`。

### 能把 Meta、Google 和 TikTok 的销售额加起来吗？

不能。同一笔订单可能被多个平台同时计入，加总后会超过店铺实际销售额。请以店铺净收入为准。

### Meta 购买事件为什么会重复？

Meta 需要识别出浏览器事件和服务端事件是同一笔购买，通常靠相同的事件名称和 `event_id`。如果 ID 不一致或缺失，一笔订单就可能被算两次。刷新感谢页也可能再次发送事件。

### 应该用哪种归因模型？

没有一种模型适合所有决策。对账脚本会对比六种：首次触点、末次触点、末次非直接触点、线性、时间衰减和基于位置。如果某个渠道的首次触点表现好、末次触点表现差，它可能负责带来新客户，再由其他渠道促成购买。

### 只支持 Shopify 吗？

不是。CSV 导入目前支持 Shopify 订单，其他电商平台的数据可以整理成 JSON 格式使用。

## 配合 Attribuly 使用

这些脚本检查的是你自己导出的数据。如果想持续追踪归因，[Attribuly Attribution](https://attribuly.com/product/attribution/) 可以为 Shopify 和 WooCommerce 店铺记录跨渠道的用户旅程。

| 仓库 | 用途 | Attribuly 账号 |
| :--- | :--- | :--- |
| [`ecommerce-dtc-skills`](https://github.com/Attribuly-US/ecommerce-dtc-skills) | 用 AI agent 分析 Attribuly 实时数据 | Enterprise 套餐或 7 天试用 |
| [`ecom-seo-geo-skills`](https://github.com/Attribuly-US/ecom-seo-geo-skills) | 审查电商 SEO、跟踪 AI 搜索可见度 | 不需要 |
| [`attribuly-setup`](https://github.com/Attribuly-US/attribuly-setup) | 在 AI 助手引导下配置 Attribuly | 需要 |

## 参与贡献

发现问题或有建议，欢迎[提交 issue](https://github.com/Attribuly-US/ecom-attribution-skills/issues)，请勿包含真实的店铺或客户数据。提交 pull request 前请先运行测试：

```bash
npm test
```

## 许可证

[MIT](./LICENSE)
