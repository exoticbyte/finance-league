-- Every possible matchup, settled best of three: past year, last quarter, quarters won.
-- Each one is a margin over the team's own conference.
-- Ties go to the better seed.
CREATE TABLE matchups AS
WITH scored AS (
    SELECT a.season, a.seed AS seed_a, b.seed AS seed_b,
           (a.growth_margin       > b.growth_margin)
         + (a.last_quarter_margin > b.last_quarter_margin)
         + (a.win_margin          > b.win_margin) AS points_a,
           (b.growth_margin       > a.growth_margin)
         + (b.last_quarter_margin > a.last_quarter_margin)
         + (b.win_margin          > a.win_margin) AS points_b
    FROM playoff_field a
    JOIN playoff_field b ON b.season = a.season AND b.seed <> a.seed
)
SELECT *,
       CASE WHEN points_a > points_b THEN seed_a
            WHEN points_b > points_a THEN seed_b
            ELSE MIN(seed_a, seed_b) END AS winner
FROM scored;

-- The bracket. Each round joins the winners of neighboring games: 1 and 2, 3 and 4, and so on.
CREATE TABLE bracket AS
WITH first_round (game, seed_a, seed_b) AS (
    VALUES (1, 1, 16), (2, 8, 9), (3, 5, 12), (4, 4, 13), (5, 6, 11), (6, 3, 14), (7, 7, 10), (8, 2, 15)
),
m AS (SELECT * FROM matchups),
round_1 AS (
    SELECT g.game, m.* FROM first_round g JOIN m ON m.seed_a = g.seed_a AND m.seed_b = g.seed_b
),
round_2 AS (
    SELECT (x.game + 1) / 2 AS game, m.*
    FROM round_1 x JOIN round_1 y ON y.season = x.season AND x.game % 2 = 1 AND y.game = x.game + 1
    JOIN m ON m.season = x.season AND m.seed_a = x.winner AND m.seed_b = y.winner
),
round_3 AS (
    SELECT (x.game + 1) / 2 AS game, m.*
    FROM round_2 x JOIN round_2 y ON y.season = x.season AND x.game % 2 = 1 AND y.game = x.game + 1
    JOIN m ON m.season = x.season AND m.seed_a = x.winner AND m.seed_b = y.winner
),
round_4 AS (
    SELECT 1 AS game, m.*
    FROM round_3 x JOIN round_3 y ON y.season = x.season AND x.game = 1 AND y.game = 2
    JOIN m ON m.season = x.season AND m.seed_a = x.winner AND m.seed_b = y.winner
)
SELECT 1 AS round, * FROM round_1
UNION ALL SELECT 2, * FROM round_2
UNION ALL SELECT 3, * FROM round_3
UNION ALL SELECT 4, * FROM round_4;
