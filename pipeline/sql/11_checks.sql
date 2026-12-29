-- Data quality checks. Every row returned is a problem, so a clean load returns nothing.
SELECT 'revenue is zero or negative' AS problem, team_id, quarter_end AS detail
FROM revenue WHERE revenue_musd <= 0
UNION ALL
SELECT 'gap between quarters', team_id, previous || ' to ' || quarter_end
FROM (SELECT team_id, quarter_end,
             LAG(quarter_end) OVER (PARTITION BY team_id ORDER BY quarter_end) AS previous
      FROM revenue)
WHERE julianday(quarter_end) - julianday(previous) NOT BETWEEN 80 AND 100
UNION ALL
SELECT 'latest quarter is stale', team_id, MAX(quarter_end)
FROM revenue GROUP BY team_id
HAVING julianday((SELECT MAX(quarter_end) FROM revenue)) - julianday(MAX(quarter_end)) > 100
UNION ALL
SELECT 'revenue jumped or fell more than 5x, not reviewed', team_id, quarter_end
FROM (SELECT team_id, quarter_end, revenue_musd,
             LAG(revenue_musd) OVER (PARTITION BY team_id ORDER BY quarter_end) AS previous
      FROM revenue)
WHERE (revenue_musd > 5 * previous OR previous > 5 * revenue_musd)
  AND (team_id, quarter_end) NOT IN (SELECT team_id, quarter_end FROM reviewed_outliers)
UNION ALL
SELECT 'conference does not have 8 teams', conference_id, COUNT(*)
FROM teams GROUP BY conference_id HAVING COUNT(*) <> 8
UNION ALL
SELECT 'metric out of range', team_id, metric || ' ' || reported
FROM industry_metrics WHERE reported NOT BETWEEN -100 AND 200
UNION ALL
SELECT 'counted growth has no matching quarter', team_id, quarter_end
FROM counted_growth WHERE (team_id, quarter_end) NOT IN (SELECT team_id, quarter_end FROM revenue)
UNION ALL
SELECT 'counted growth names a deal that is not on file', team_id, left_out
FROM counted_growth WHERE kind = 'deal' AND (team_id, left_out) NOT IN (SELECT team_id, bought FROM deals);
