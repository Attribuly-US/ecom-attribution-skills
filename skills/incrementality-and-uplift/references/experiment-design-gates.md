# Matched-Control Difference-in-Differences (DiD) Experiment Gates

Naive before/after comparisons (`postRevenue - preRevenue`) fail in e-commerce because seasonality, paydays, weather, and site-wide sales move all pages together.

## 1. Difference-in-Differences (DiD) Formula
Given a **Treatment** group (changed pages/geos) and a **Matched Control** group (unchanged similar pages/geos) over aligned Pre and Post windows:

```text
controlGrowthRate     = (controlPost - controlPre) / controlPre
expectedTreatmentPost = treatmentPre * (1 + controlGrowthRate)
incrementalLift       = treatmentPost - expectedTreatmentPost
relativeLiftPct       = incrementalLift / expectedTreatmentPost
```

Example: Treatment grew `+22%` after launch, while Matched Control grew `+18%` due to seasonal demand → true incremental DiD lift is only **`+3.4%`**, NOT `+22%`!

## 2. Four Mandatory Validity Gates
1. **Minimum Duration (No Peeking)**: require at least `28` days (`4–8` weeks for SEO/GEO/e-commerce) to span full weekly cycles and crawl/index lag. Stopping early after 5 lucky days invalidates inference (`status: "too_early_do_not_call"`).
2. **Pre-Period Parallel Trends**: verify that Treatment and Control tracked similarly across pre-launch periods (`|preGrowthTreatment - preGrowthControl| <= 10%`). If they were already diverging before launch, flag `parallel_trends_warning`.
3. **Minimum Baseline Volume**: tiny baselines (e.g., `< 20` orders per arm in pre or post) have huge random variance — flag `underpowered_sample`.
4. **Confounder Audit**: record overlapping site-wide promotions, hero SKU stockouts, major pricing changes, or tracking/attribution code edits. Any active major confounder marks the test `confounded_review_required`.
