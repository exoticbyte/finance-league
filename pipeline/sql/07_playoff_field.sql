-- Sixteen teams a season: every conference leader (three or more teams), then the best of the rest.
CREATE TABLE playoff_field AS
WITH ranked AS (
    SELECT *,
           ROW_NUMBER() OVER (PARTITION BY season, conference_id
                              ORDER BY growth_margin DESC, win_rate DESC, counted_growth DESC, team_id) AS conference_rank,
           COUNT(*)     OVER (PARTITION BY season, conference_id)                                       AS conference_teams
    FROM margins
),
queue AS (
    SELECT *,
           (conference_rank = 1 AND conference_teams >= 3) AS auto_bid,
           ROW_NUMBER() OVER (
               PARTITION BY season
               ORDER BY (conference_rank = 1 AND conference_teams >= 3) DESC,
                        growth_margin DESC, win_rate DESC, counted_growth DESC, team_id
           ) AS place_in_line
    FROM ranked
)
SELECT season, team_id, conference_id, auto_bid, growth_margin, last_quarter_margin, win_margin,
       CASE WHEN place_in_line <= 16 THEN
           ROW_NUMBER() OVER (PARTITION BY season, place_in_line <= 16
                              ORDER BY growth_margin DESC, win_rate DESC, counted_growth DESC, team_id)
       END AS seed,                                -- NULL for the first four out
       place_in_line
FROM queue
WHERE place_in_line <= 20;
