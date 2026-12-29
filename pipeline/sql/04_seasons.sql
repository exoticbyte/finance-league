-- One season per calendar quarter. The current season is the quarter most teams last reported.
CREATE TABLE seasons AS
WITH latest AS (
    SELECT strftime('%Y', quarter_end) * 4 + (strftime('%m', quarter_end) + 2) / 3 - 1 AS season_id
    FROM quarter_results
    WHERE quarters_ago = 1 AND growth_past_year IS NOT NULL
),
current AS (
    SELECT season_id FROM latest GROUP BY season_id ORDER BY COUNT(*) DESC, season_id DESC LIMIT 1
)
SELECT season_id - back                                                            AS season_id,
       'Q' || ((season_id - back) % 4 + 1) || ' ' || ((season_id - back) / 4)      AS season,
       back = 0                                                                    AS is_current
FROM current, (SELECT 0 AS back UNION ALL SELECT 1 UNION ALL SELECT 2);

-- Each team's numbers for each season, and the growth that counts.
-- Growth counts as reported unless a purchase, a one-time item or an investment swing moved it. Then the
-- figure without it counts. If nobody has published one, it stays NULL and the team is level with its conference.
CREATE TABLE season_lines AS
WITH results AS (
    SELECT q.*,
           strftime('%Y', quarter_end) * 4 + (strftime('%m', quarter_end) + 2) / 3 - 1 AS season_id,
           SUM(result = 'W') OVER so_far                                               AS wins,
           COUNT(result)     OVER so_far                                               AS games,
           MAX(quarters_ago = 1 AND growth_past_year IS NOT NULL) OVER (PARTITION BY team_id) AS is_ranked
    FROM quarter_results q
    WINDOW so_far AS (PARTITION BY team_id ORDER BY quarter_end)           -- running total up to this quarter
)
SELECT n.season, n.is_current, r.team_id, t.conference_id, r.quarter_end,
       r.growth_past_year, r.growth_vs_last_quarter,
       r.wins, r.games - r.wins AS losses, 100.0 * r.wins / r.games AS win_rate,
       CASE WHEN g.team_id IS NOT NULL THEN g.growth_percent
            WHEN d.team_id IS NOT NULL OR i.team_id IS NOT NULL THEN NULL
            ELSE r.growth_past_year END                                    AS counted_growth,
       CASE WHEN g.moved_quarter = 1 OR before.moved_quarter = 1 OR i.team_id IS NOT NULL
              OR d.closed > date(r.quarter_end, '+1 day', '-3 months', '-1 day') THEN NULL   -- closed this quarter
            ELSE r.growth_vs_last_quarter END                              AS counted_last_quarter,
       COALESCE(g.kind, CASE WHEN d.team_id IS NOT NULL THEN 'deal'
                          WHEN i.team_id IS NOT NULL THEN 'investment' END) AS left_out_kind,
       COALESCE(g.left_out, d.bought, CASE WHEN i.team_id IS NOT NULL THEN 'Investment gains and losses' END) AS left_out,
       g.basis                                                             AS left_out_basis,
       COALESCE(g.source_url, d.source_url, i.source_url)                                AS left_out_source
FROM seasons n
JOIN results r ON (n.is_current AND r.quarters_ago = 1)
               OR (NOT n.is_current AND r.season_id = n.season_id)
JOIN teams t   ON t.team_id = r.team_id
LEFT JOIN counted_growth g      ON g.team_id = r.team_id AND g.quarter_end = r.quarter_end
LEFT JOIN counted_growth before ON before.team_id = r.team_id
                               AND before.quarter_end = date(r.quarter_end, '+1 day', '-3 months', '-1 day')
LEFT JOIN deals d ON d.team_id = r.team_id                                 -- a deal lifts growth until it has
                 AND d.closed <= r.quarter_end                             -- been owned for the whole of the
                 AND d.closed > date(r.quarter_end, '+1 day', '-15 months')  -- year-earlier quarter
LEFT JOIN investment_revenue i ON i.team_id = r.team_id
WHERE r.growth_past_year IS NOT NULL
  AND r.is_ranked;
