-- Each quarter is a game against the quarter before it.
-- LAG(x, 1) looks back one quarter. LAG(x, 4) looks back to the same quarter a year earlier.
CREATE TABLE quarter_results AS
WITH history AS (
    SELECT
        team_id,
        quarter_end,
        revenue_musd,
        LAG(revenue_musd, 1) OVER by_team AS prior_quarter,
        LAG(revenue_musd, 4) OVER by_team AS year_earlier,
        ROW_NUMBER() OVER (PARTITION BY team_id ORDER BY quarter_end DESC) AS quarters_ago
    FROM revenue
    WINDOW by_team AS (PARTITION BY team_id ORDER BY quarter_end)
)
SELECT
    team_id,
    quarter_end,
    revenue_musd,
    quarters_ago,                                                       -- 1 = the latest quarter
    CASE WHEN prior_quarter IS NULL         THEN NULL
         WHEN revenue_musd > prior_quarter  THEN 'W'
         ELSE 'L' END                                      AS result,   -- a tie is a loss
    100.0 * (revenue_musd - prior_quarter) / prior_quarter AS growth_vs_last_quarter,
    100.0 * (revenue_musd - year_earlier)  / year_earlier  AS growth_past_year
FROM history;
