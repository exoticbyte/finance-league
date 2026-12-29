-- Current winning or losing streak.
-- Find the most recent quarter whose result differs from the latest one, then count the quarters since.
CREATE TABLE streaks AS
WITH latest AS (
    SELECT team_id, result FROM quarter_results WHERE quarters_ago = 1
),
last_break AS (
    SELECT q.team_id, MIN(q.quarters_ago) AS broke_at
    FROM quarter_results q
    JOIN latest l ON l.team_id = q.team_id
    WHERE q.result IS NULL OR q.result <> l.result
    GROUP BY q.team_id
)
SELECT l.team_id, l.result AS streak_type, b.broke_at - 1 AS streak_length
FROM latest l
JOIN last_break b ON b.team_id = l.team_id;
