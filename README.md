# Sales Dashboard Analysis | Margin Desk

A fictional retailer closed two comparable sales cohorts. Sales grew sharply, but how much additional gross margin survived markdowns, refunds, and rising unit costs? This portfolio case reconciles the drivers in cents and separates a promotion association from a causal claim.

[Open the interactive dashboard](https://sales-margin-desk-rp.guidingporcupine32.chatgpt.site/)

## What the numbers say

| Same +30-day cutoff | Baseline | Comparison | Change |
|---|---:|---:|---:|
| Net sales | $7,085,031.26 | $8,920,195.57 | +$1,835,164.31 |
| Retained gross margin | $2,465,441.62 | $2,662,097.39 | +$196,655.77 |
| Gross margin rate | 34.80% | 29.84% | −4.95 percentage points |

Larger volume contributed **$477,227.31** on baseline economics, but deeper markdowns (**−$317,024.75**) and landed-cost changes (**−$297,748.61**) absorbed much of the benefit from volume, mix, and list-price gains. The +7-day close put the increase in margin dollars at **$270,747.99**, overstating the improvement by **$74,092.22** relative to the +30-day close. Both cutoffs are applied equally to both cohorts. Rate change uses unrounded ratios.

Promoted lines carried **$8.86** gross margin per line against **$18.18** for non-promoted lines after standardizing across 864 sufficiently supported SKU × channel × region cells. The unadjusted gap was **−$9.23** per line and standardized gap **−$9.32**. These are **descriptive**, not sales lift. Promoted conditions were not randomized, lines within a stratum can still differ, and order volume without a promotion is not observed.

## Explore the case

1. Select a category and sales channel. Toggle an early (+7-day) or aged (+30-day) close.
2. Inspect each driver in the waterfall, or export a cents-based bridge for your current filters.
3. Compare both closes for the same comparison cohort and inspect the all-channel promotion evidence.
4. Try the planning sandbox with avoided refunds, a supplier rebate, and an additional selling fee. The original close stays unchanged; a separate scenario CSV records settings and the exact cents bridge.
5. Use the Excel audit extract to independently pivot region × channel × category detail.

## Data and methods

- **320,000 synthetic order-line facts**, of which **22,214** include a linked refund event in the fixture. Four regions, three channels, four categories, 72 SKUs, two consecutive 28-day order cohorts. No employer, customer, sales, or payment data are used.
- Orders include unit count, list price, markdown, landed cost, promo flag, and optional refund quantity/day. No basket-level customer IDs or inferred causal assignments. The generated source fixture can be saved as CSV.gz.
- A refund is recognized if its event day is strictly before day 28 + cutoff days (zero-based day indices), measured relative to each cohort's starting point. Recognition affects refunds and inventory cost recovery. The SQL audit's *later_hindsight_units* is known to the simulator ex post, not an operational forecast.
- Net sales = booked list amount − markdowns − recognized refunds. Retained gross margin = net sales − landed cost of units sold + recognized returns' recovered inventory value. Recovery is fixed to 80% of landed unit cost, rounded down to cents; overhead, fees, tax and chargebacks are excluded.
- The bridge moves total units at baseline aggregate economics, swaps in the full current mix at baseline cell rates, then replaces list price, markdown, refund, landed cost and recovery components. Fixed ordering makes the decomposition auditable, but it is not unique or causal. Component endpoints are rounded once to cents; all reported steps reconcile exactly.
- The promotion analysis keeps comparison-period SKU × sales-channel × region cells with at least 12 lines in both treatments at +30 days. Both group means are weighted to the same pooled cell mix. Cell comparison remains vulnerable to selection on time, campaign and other unobserved factors.

## Technical skills demonstrated

| Skill | Working evidence |
| --- | --- |
| SQL analytics and control testing | [Independent SQL aggregation](close-audit.sql) and [80 reconciliation checks](sql_audit.py) |
| Excel and KPI aggregation | [Pivot-ready source](excel-close-audit.csv), with explicit filters and ratio calculation below |
| Impact analysis and business rules | [Additive margin bridge and refund-cutoff logic](build.py), [regression tests](test_sales.py) |
| Dashboard design | [Interactive decision desk](index.html), with scope filters and drill-down export |

## Planning sandbox

The three sliders are applied only to the selected comparison cohort and return-recognition window. Avoided refunds improve retained sales but reduce recovery on the corresponding returned inventory. A supplier rebate is applied to net landed cost after that recovery adjustment. The additional selling fee applies to projected net sales. Each adjustment is rounded once to integer cents. Scenario inputs do not change sales units, price, markdown assumptions, the main analytical bridge, the promotion evidence, or the original export. Adjusted contribution includes only the modeled extra fee beyond gross margin and does not imply that fixed costs or all channel fees are represented.

Run **node test_scenario.cjs** for scenario-only math checks. The browser smoke test covers the controls and both CSV exports.

## SQL and Excel audit

**close-audit.sql** is independent SQLite aggregation over synthetic ledger rows. **sql_audit.py** recreates the source, executes the SQL, then checks nine component totals plus net sales and margin for **80 distinct period × cutoff × dashboard scope combinations** against the separately generated Python summary. **excel-close-audit.csv** contains all 192 audited input cells; it is Excel-ready, not a claim of a native PivotTable workbook.

In Excel use **Data → From Text/CSV**. Import cents columns as whole numbers. Add **cutoff_days** to the PivotTable filter (choose a single cutoff; combining cutoffs double counts sales). Use **period** as columns and region/channel/category as rows or slicers. Sum **net_sales_cents** and **gross_margin_cents**. Divide by 100 for dollars; divide aggregated margin by aggregated net sales for the rate, rather than taking an average of cell rates.

## Run and verify

Python 3 standard library (including SQLite), plus a modern browser. Rebuild the fixed-seed snapshot with:

    python build.py
    python sql_audit.py
    python -m unittest -v
    python -m http.server 8000

Open http://localhost:8000 or open index.html directly. To produce the full synthetic source ledger, run **python build.py --ledger orders-and-refunds.csv.gz**. Optional browser checks: with Playwright installed, set **BROWSER_EXECUTABLE** to a browser binary if needed and run **node smoke.cjs**. Default data is a supported full-size fixture; small developer seeds may lack overlapping comparison cells.

**Recommendation:** Publish the aged close beside the early estimate. Audit offer depth, the return window, and landed costs before expanding promotions. Use a randomized holdout or credible quasi-experimental design to test incremental demand and retained margin.

---

## Original project documentation (preserved)

The prior source files and their original results have not been replaced or published elsewhere. The notes below refer to the original project, not to the new synthetic Margin Desk.

# 📊 Sales Dashboard Analysis

## 🔹 Project Overview
This project analyzes sales performance across regions and products to help decision-makers identify trends, improve forecasting, and optimize sales strategies.

## 🔹 Business Analyst Deliverables
- Business Requirement Document (BRD)
- User Stories: e.g., “As a Sales Manager, I want to view revenue trends by region to identify growth opportunities.”
- Sales Reporting Workflow (AS-IS and TO-BE)
- KPI Definitions: Revenue Growth, Top Products, Regional Sales

## 🔹 Technical Deliverables
- Data: `sales_data.csv`
- SQL queries for sales analysis
- Power BI / Tableau Dashboard (`Sales_Dashboard.pbix`)
- Visualizations: Revenue by region, product, and time

## 🔹 Tools Used
- Power BI / Tableau
- SQL
- Excel

## 🔹 Sample Insights
- The West region generated the highest revenue (35% of total).
- Laptops and Phones accounted for 60% of total sales.
- Sales peaked in Q4, aligning with holiday season trends.

---
