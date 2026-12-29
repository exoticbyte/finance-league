"""Checks the SQL against a second calculation in plain Python.

npm run test:python
"""

import unittest
from itertools import pairwise
from statistics import median

import pipeline


class PipelineTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db, _ = pipeline.build(":memory:")
        cls.addClassCleanup(cls.db.close)

    def test_growth_matches_a_plain_python_calculation(self):
        for row in self.db.execute("SELECT * FROM standings"):
            history = [
                r[0]
                for r in self.db.execute(
                    "SELECT revenue_musd FROM revenue WHERE team_id = ? ORDER BY quarter_end",
                    (row["team_id"],),
                )
            ]
            expected = 100 * (history[-1] - history[-5]) / history[-5]
            self.assertAlmostEqual(row["growth_past_year"], expected, places=6, msg=row["name"])

    def test_streaks_match_a_plain_python_calculation(self):
        for row in self.db.execute("SELECT * FROM standings"):
            history = [
                r[0]
                for r in self.db.execute(
                    "SELECT revenue_musd FROM revenue WHERE team_id = ? ORDER BY quarter_end",
                    (row["team_id"],),
                )
            ]
            games = ["W" if now > before else "L" for before, now in pairwise(history)]
            length = 0
            for game in reversed(games):
                if game != games[-1]:
                    break
                length += 1
            self.assertEqual(row["streak"], f"{games[-1]}{length}", msg=row["name"])

    def test_margins_match_a_plain_python_calculation(self):
        """Counted growth minus the conference median, or the league's if fewer than three, held to 20 points."""
        lines = [dict(r) for r in self.db.execute("SELECT * FROM margins")]
        for season in {r["season"] for r in lines}:
            league = [r for r in lines if r["season"] == season]
            for column, margin, cap in (
                ("counted_growth", "growth_margin", 20),
                ("counted_last_quarter", "last_quarter_margin", 20),
                ("win_rate", "win_margin", 1000),
            ):
                for r in league:
                    own = [
                        x[column]
                        for x in league
                        if x["conference_id"] == r["conference_id"] and x[column] is not None
                    ]
                    typical = median(
                        own if len(own) >= 3 else [x[column] for x in league if x[column] is not None]
                    )
                    expected = 0 if r[column] is None else max(-cap, min(cap, r[column] - typical))
                    self.assertAlmostEqual(
                        r[margin], expected, places=5, msg=f"{season} {r['team_id']} {column}"
                    )

    def test_bought_growth_never_counts(self):
        """Every team that recently bought its growth is judged on a figure without the deal, or is level."""
        for r in (
            self.db.execute("""
                SELECT m.*, d.bought FROM margins m JOIN deals d ON d.team_id = m.team_id
                WHERE d.closed <= m.quarter_end AND d.closed > date(m.quarter_end, '+1 day', '-15 months')""")
        ):
            self.assertNotEqual(r["counted_growth"], r["growth_past_year"], msg=r["team_id"])
            if r["counted_growth"] is None:
                self.assertEqual(r["growth_margin"], 0, msg=r["team_id"])

    def test_a_deal_stops_mattering_once_both_years_include_it(self):
        row = self.db.execute("SELECT * FROM margins WHERE team_id = 'blackrock' AND is_current").fetchone()
        self.assertEqual(row["counted_growth"], row["growth_past_year"])  # HPS joined on July 1, 2025

    def test_playoff_field(self):
        for (season,) in self.db.execute("SELECT season FROM seasons").fetchall():
            seeds = [
                r[0]
                for r in self.db.execute(
                    "SELECT seed FROM playoff_field WHERE season = ? AND seed IS NOT NULL ORDER BY seed",
                    (season,),
                )
            ]
            self.assertEqual(seeds, list(range(1, 17)))

    def test_bracket_matches_a_plain_python_playoff(self):
        for (season,) in self.db.execute("SELECT season FROM seasons").fetchall():
            field = {
                r["seed"]: r
                for r in self.db.execute(
                    "SELECT * FROM playoff_field WHERE season = ? AND seed IS NOT NULL", (season,)
                )
            }

            def winner(a, b, field=field):
                categories = ("growth_margin", "last_quarter_margin", "win_margin")
                a_wins = sum(field[a][c] > field[b][c] for c in categories)
                b_wins = sum(field[b][c] > field[a][c] for c in categories)
                return min(a, b) if a_wins == b_wins else a if a_wins > b_wins else b

            alive = [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15]
            for number in range(1, 5):
                alive = [winner(a, b) for a, b in zip(alive[::2], alive[1::2], strict=True)]
                from_sql = [
                    r[0]
                    for r in self.db.execute(
                        "SELECT winner FROM bracket WHERE season = ? AND round = ? ORDER BY game",
                        (season, number),
                    )
                ]
                self.assertEqual(from_sql, alive, msg=f"{season} round {number}")

    def test_head_to_head_never_awards_more_than_six(self):
        row = self.db.execute("""
            SELECT MAX(x.categories_won + y.categories_won)
            FROM head_to_head x JOIN head_to_head y ON y.team_a = x.team_b AND y.team_b = x.team_a""").fetchone()
        self.assertEqual(row[0], 6)

    def test_bad_data_stops_the_export(self):
        db, _ = pipeline.build(":memory:")
        self.addCleanup(db.close)
        db.execute(
            "UPDATE revenue SET revenue_musd = revenue_musd * 1000 "
            "WHERE team_id = 'visa' AND quarter_end = '2026-09-30'"
        )
        with self.assertRaises(SystemExit):
            pipeline.check(db)


if __name__ == "__main__":
    unittest.main()
