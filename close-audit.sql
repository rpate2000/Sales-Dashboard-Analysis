-- SQLite audit: two cohort-relative snapshots. All monetary amounts are integer cents.
-- The runner owns the raw table. Keep this file independently executable in SQLite.
WITH cuts(cutoff_days) AS (VALUES (7), (30)), observed AS (
 SELECT cuts.cutoff_days, l.*,
        CASE WHEN refund_day >= 0 AND refund_day < 28 + cuts.cutoff_days
             THEN refunded_units ELSE 0 END AS recognized_return_units
 FROM raw_order_lines l CROSS JOIN cuts
)
SELECT cutoff_days,period,region,channel,category,
       COUNT(*) AS order_lines,
       SUM(units) AS units,
       SUM(units*price) AS gross_cents,
       SUM(units*markdown) AS markdown_cents,
       SUM(recognized_return_units*(price-markdown)) AS refund_cents,
       SUM(units*cost) AS landed_cost_cents,
       SUM(recognized_return_units*(cost*80/100)) AS recovery_cents,
       SUM(recognized_return_units) AS returned_units,
       SUM(refunded_units-recognized_return_units) AS later_hindsight_units,
       SUM(units*price - units*markdown
           - recognized_return_units*(price-markdown)) AS net_sales_cents,
       SUM(units*price - units*markdown
           - recognized_return_units*(price-markdown) - units*cost
           + recognized_return_units*(cost*80/100)) AS gross_margin_cents
FROM observed
GROUP BY cutoff_days,period,region,channel,category
ORDER BY cutoff_days,period,region,channel,category;
