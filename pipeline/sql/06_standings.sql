-- The league table: the current season, ranked by margin over the team's own conference.
-- Ties go to the team that has won more of its quarters, then the bigger counted growth.
CREATE TABLE standings AS
SELECT
    ROW_NUMBER() OVER best                                  AS league_rank,
    ROW_NUMBER() OVER (PARTITION BY m.conference_id
                       ORDER BY m.growth_margin DESC, m.win_rate DESC, m.counted_growth DESC, m.team_id) AS conference_rank,
    m.team_id, t.name, t.ticker, m.conference_id, m.quarter_end, q.revenue_musd,
    m.growth_past_year, m.growth_vs_last_quarter, m.counted_growth, m.typical_growth, m.growth_margin,
    m.left_out_kind, m.left_out,
    m.wins, m.losses, m.win_rate,
    s.streak_type || s.streak_length                        AS streak
FROM margins m
JOIN teams t           ON t.team_id = m.team_id
JOIN quarter_results q ON q.team_id = m.team_id AND q.quarters_ago = 1
JOIN streaks s         ON s.team_id = m.team_id
WHERE m.is_current
WINDOW best AS (ORDER BY m.growth_margin DESC, m.win_rate DESC, m.counted_growth DESC, m.team_id);

-- Conferences side by side. Typical growth is left out when a conference has fewer than three figures.
CREATE TABLE conference_summary AS
SELECT c.conference_id, c.name, c.division,
       COUNT(s.team_id)    AS ranked_teams,
       (SELECT median FROM typical t JOIN seasons n ON n.season = t.season AND n.is_current
         WHERE t.conference_id = c.conference_id AND t.measure = 'growth' AND t.n >= 3) AS median_growth,
       SUM(s.revenue_musd) AS combined_revenue
FROM conferences c
LEFT JOIN standings s ON s.conference_id = c.conference_id                 -- keeps all-private conferences
GROUP BY c.conference_id;
