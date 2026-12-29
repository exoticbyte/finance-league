-- Every team is measured against its own conference, so a bank competes with banks before it meets a fintech.
-- "Typical" is the median. SQLite has no MEDIAN(), so rank the rows and average the middle one or two.
CREATE TABLE typical AS
WITH measures AS (
    SELECT season, conference_id, 'growth'       AS measure, counted_growth       AS value FROM season_lines
    UNION ALL
    SELECT season, conference_id, 'last quarter',            counted_last_quarter          FROM season_lines
    UNION ALL
    SELECT season, conference_id, 'win rate',                win_rate                      FROM season_lines
),
groups AS (                                                                -- each conference, then the whole league
    SELECT season, conference_id, measure, value FROM measures WHERE value IS NOT NULL
    UNION ALL
    SELECT season, 'league', measure, value FROM measures WHERE value IS NOT NULL
),
ordered AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY season, conference_id, measure ORDER BY value) AS position,
              COUNT(*)     OVER (PARTITION BY season, conference_id, measure)                AS n
    FROM groups
)
SELECT season, conference_id, measure, n,
       AVG(CASE WHEN position IN ((n + 1) / 2, (n + 2) / 2) THEN value END) AS median
FROM ordered
GROUP BY season, conference_id, measure;

-- Margin: points above or below the conference's typical figure. A conference with fewer than three
-- figures uses the league's. Growth margins stop at 20 points, so one freak quarter can't decide a season.
-- Rounding to six places keeps equal margins equal, since tiny computing errors would break ties at random.
CREATE TABLE margins AS
WITH compared AS (
    SELECT l.*,
           (SELECT median FROM typical t WHERE t.season = l.season AND t.measure = 'growth'
              AND t.conference_id IN (l.conference_id, 'league') AND t.n >= 3
            ORDER BY t.conference_id = 'league' LIMIT 1) AS typical_growth,
           (SELECT median FROM typical t WHERE t.season = l.season AND t.measure = 'last quarter'
              AND t.conference_id IN (l.conference_id, 'league') AND t.n >= 3
            ORDER BY t.conference_id = 'league' LIMIT 1) AS typical_last_quarter,
           (SELECT median FROM typical t WHERE t.season = l.season AND t.measure = 'win rate'
              AND t.conference_id IN (l.conference_id, 'league') AND t.n >= 3
            ORDER BY t.conference_id = 'league' LIMIT 1) AS typical_win_rate
    FROM season_lines l
)
SELECT *,
       ROUND(MAX(-20, MIN(20, COALESCE(counted_growth       - typical_growth,       0))), 6) AS growth_margin,
       ROUND(MAX(-20, MIN(20, COALESCE(counted_last_quarter - typical_last_quarter, 0))), 6) AS last_quarter_margin,
       ROUND(win_rate - typical_win_rate, 6)                                              AS win_margin
FROM compared;
