-- The earnings schedule, with what each team has to beat and how it did in the same quarter last year.
CREATE TABLE game_day AS
SELECT g.report_date, g.report_time_et, g.team_id, t.name, g.source_url,
       last.quarter_end                            AS last_quarter,
       last.revenue_musd                           AS line,                 -- last quarter's revenue
       ago.revenue_musd                            AS year_earlier,
       ago.quarter_end                             AS year_earlier_quarter,
       ago.result                                  AS year_earlier_result
FROM report_schedule g
JOIN teams t                ON t.team_id = g.team_id
JOIN quarter_results last   ON last.team_id = g.team_id AND last.quarters_ago = 1
LEFT JOIN quarter_results ago ON ago.team_id = g.team_id AND ago.quarters_ago = 4;
