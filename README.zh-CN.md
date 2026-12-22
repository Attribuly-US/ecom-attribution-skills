# ecom-attribution-skills

[English](./README.md)

一套面向电商独立站与增长团队的开源归因与效果度量 Skill 集合，覆盖 **多平台归因对账（Source of Truth vs 广告后台 vs GA4 vs 多触点模型）**、**引荐源与客户旅程清洗**、**4–8 周增量对照实验（DiD）复盘**、**服务端 CAPI / 转化追踪审计** 以及 **暗社交（Dark Social）与 AI 搜索归因盲区三角印证**。

全部附带 **零外部依赖的可运行 Node.js 校验脚本** 与完整单元测试，兼容 Claude Code、Antigravity、Codex、Cursor。

姊妹仓库：[`Attribuly-US/ecom-seo-geo-skills`](https://github.com/Attribuly-US/ecom-seo-geo-skills)（营收优先电商 SEO、证据级 GEO、竞品政策、API 计费护栏与 AI Agent 评测门禁）。

---

## 解决哪些真实归因痛点

- **为什么各广告平台加起来比店铺总订单还多**：把「单一真值订单账本（去重成交）」和「各平台/各模型分配功劳」彻底拆开，设置退款/汇率/时区容差带并量化虚高比例。
- **First-touch / Linear / Last-touch 谁对谁错**：同一批订单路径同时跑 6 种归因模型并排对比——模型间的差值直接揭示哪些渠道在“种草”、哪些渠道在“收割”。
- **支付网关与结账跳回污染归因**：自动清洗 `checkout.stripe.com`、`paypal.com`、OAuth 登录页和自有子域名伪引荐；单列「仅靠结账/购物车访问计入自然搜索参与」的订单；跨域传参执行 fail-closed PII 泄露拦截。
- **改了 SEO 或投放到底有没有真增量**：用 4–8 周匹配对照组 **双重差分（DiD）** 核算扣除退款后的净增量，自动校验实验前平行趋势、拦截偷看提前叫停与大促混杂项。
- **浏览器像素 + 服务端 CAPI 重复计数或漏传**：量化 `event_id` 去重匹配率、抓出感谢页刷新重复单、核对 GA4 AI 助手与 UTM 规范，并强制每条诊断标明 **Observed（实测）/ Reported（口述）/ Inferred（推断）**。
- **暗社交与 AI 搜索不可见触点**：把结账后“你是怎么知道我们的”自报问卷、品牌搜索词趋势、Direct 流量与 AI 引荐分层交叉印证，绝不拍脑袋乘系数虚构收入。

---

## 包含的 5 个 Skill

| Skill | 核心能力 | 零依赖校验脚本 |
|---|---|---|
| [`attribution-reconciliation`](./skills/attribution-reconciliation/SKILL.md) | 订单真值 vs 广告平台 vs GA4 对账、过报虚高检测、6 模型多触点对比与渠道角色诊断 | [`reconcile-attribution.mjs`](./skills/attribution-reconciliation/scripts/reconcile-attribution.mjs) |
| [`referrer-and-journey-hygiene`](./skills/referrer-and-journey-hygiene/SKILL.md) | 支付/OAuth/自引荐清洗、仅结账页参与订单单列、UTM 命名审计、跨域匿名 ID 防 PII 泄露 | [`journey-hygiene-audit.mjs`](./skills/referrer-and-journey-hygiene/scripts/journey-hygiene-audit.mjs) |
| [`incrementality-and-uplift`](./skills/incrementality-and-uplift/SKILL.md) | 4–8 周匹配对照双重差分（DiD）增量校验、平行趋势检查、偷看/大促混杂警报、扣退款净增量 | [`uplift-did-check.mjs`](./skills/incrementality-and-uplift/scripts/uplift-did-check.mjs) |
| [`tracking-and-capi-audit`](./skills/tracking-and-capi-audit/SKILL.md) | 像素与服务端 CAPI `event_id` 去重率审计、感谢页刷新重单检测、GA4 渠道校验、证据分级 | [`tracking-audit-check.mjs`](./skills/tracking-and-capi-audit/scripts/tracking-audit-check.mjs) |
| [`dark-social-and-ai-triangulation`](./skills/dark-social-and-ai-triangulation/SKILL.md) | 购后问卷（HDYHAU）归一化聚类、品牌搜索/Direct 相关性分析、AI 搜索四层归因防乱相除 | [`dark-social-triangulate.mjs`](./skills/dark-social-and-ai-triangulation/scripts/dark-social-triangulate.mjs) |

---

## 安装与快速体验（无需 `npm install`，Node ≥ 22）

```bash
# Claude Code 一键安装
claude plugin marketplace add Attribuly-US/ecom-attribution-skills
claude plugin install ecom-attribution-skills

# 运行全部自动化单测
npm test

# 用内置纯虚构多渠道电商快照体验 5 个校验脚本
node skills/attribution-reconciliation/scripts/reconcile-attribution.mjs examples/synthetic-attribution-snapshot.json
node skills/referrer-and-journey-hygiene/scripts/journey-hygiene-audit.mjs examples/synthetic-attribution-snapshot.json
node skills/incrementality-and-uplift/scripts/uplift-did-check.mjs examples/synthetic-attribution-snapshot.json
node skills/tracking-and-capi-audit/scripts/tracking-audit-check.mjs examples/synthetic-attribution-snapshot.json
node skills/dark-social-and-ai-triangulation/scripts/dark-social-triangulate.mjs examples/synthetic-attribution-snapshot.json
```

## 许可协议

[MIT](./LICENSE)
