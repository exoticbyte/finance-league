-- Rank each company on the numbers its industry is judged on, as reported and as adjusted.
-- Metrics marked 'none' describe the business rather than its quality, so they get no rank.
CREATE TABLE scorecard AS
SELECT d.conference_id, d.metric, d.label, d.better, d.display_order,
       m.team_id, m.quarter_end, m.reported, m.adjusted, m.source_url,
       CASE WHEN d.better <> 'none' THEN
           RANK() OVER (PARTITION BY m.metric ORDER BY m.reported * IIF(d.better = 'lower', 1, -1)) END AS reported_rank,
       CASE WHEN d.better <> 'none' AND m.adjusted IS NOT NULL THEN
           RANK() OVER (PARTITION BY m.metric ORDER BY m.adjusted * IIF(d.better = 'lower', 1, -1) NULLS LAST) END AS adjusted_rank
FROM industry_metrics m
JOIN metric_definitions d ON d.metric = m.metric;

-- Any two ranked teams across six categories. categories_won counts the ones team_a takes.
CREATE TABLE head_to_head AS
WITH line AS (
    SELECT s.team_id, s.revenue_musd, s.growth_past_year, s.growth_vs_last_quarter, s.win_rate, s.league_rank,
           k.streak_length * IIF(k.streak_type = 'W', 1, -1) AS streak
    FROM standings s JOIN streaks k ON k.team_id = s.team_id
)
SELECT a.team_id AS team_a, b.team_id AS team_b,
       (a.revenue_musd           > b.revenue_musd)
     + (a.growth_past_year       > b.growth_past_year)
     + (a.growth_vs_last_quarter > b.growth_vs_last_quarter)
     + (a.streak                 > b.streak)
     + (a.win_rate               > b.win_rate)
     + (a.league_rank            < b.league_rank) AS categories_won
FROM line a
JOIN line b ON b.team_id <> a.team_id;
