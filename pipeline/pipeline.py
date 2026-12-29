"""Finance League data pipeline.

Loads the CSVs into SQLite, runs the SQL in order, stops if a data check fails,
and exports build/league.json. site_data.py then prepares it for the website.

    python pipeline/pipeline.py              build league.db and league.json
    python pipeline/pipeline.py --show 10    also print the top 10
"""

import argparse
import csv
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).parent
BUILD = ROOT.parent / "build"
TABLES = [
    "conferences",
    "teams",
    "revenue",
    "reviewed_outliers",  # parents before children
    "deals",
    "counted_growth",
    "investment_revenue",
    "metric_definitions",
    "industry_metrics",
    "report_schedule",
]
STEPS = [
    "02_quarter_results",
    "03_streaks",
    "04_seasons",
    "05_margins",
    "06_standings",
    "07_playoff_field",
    "08_bracket",
    "09_scorecard_and_head_to_head",
    "10_game_day",
]


def sql(name):
    return (ROOT / "sql" / f"{name}.sql").read_text(encoding="utf-8")


def load(db, table):
    """Copy one CSV into its table. Blank cells become NULL."""
    with open(ROOT / "data" / f"{table}.csv", newline="", encoding="utf-8") as f:
        rows = [{k: v or None for k, v in row.items()} for row in csv.DictReader(f)]
    columns = list(rows[0])
    placeholders = ", ".join("?" for _ in columns)
    db.executemany(
        f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})",
        [tuple(row.values()) for row in rows],
    )
    return len(rows)


def check(db):
    """Run the data checks. Any row returned is a problem."""
    problems = db.execute(sql("11_checks")).fetchall()
    if problems:
        lines = "\n".join(f"  {p['problem']}: {p['team_id']} ({p['detail']})" for p in problems)
        raise SystemExit(f"Nothing exported. Problems found: {len(problems)}\n{lines}")


def export(db):
    """Write the results the website needs."""

    def rows(query):
        return [dict(r) for r in db.execute(query)]

    league = {
        "all_conferences": rows("SELECT * FROM conferences ORDER BY rowid"),
        "teams": rows("SELECT * FROM teams ORDER BY rowid"),
        "revenue": rows("SELECT * FROM revenue ORDER BY team_id, quarter_end"),
        "standings": rows("SELECT * FROM standings ORDER BY league_rank"),
        "season_lines": rows("SELECT * FROM margins ORDER BY season, team_id"),
        "typical": rows("SELECT * FROM typical ORDER BY season, conference_id, measure"),
        "investment_revenue": rows("SELECT * FROM investment_revenue"),
        "counted_growth": rows("SELECT * FROM counted_growth ORDER BY team_id, quarter_end"),
        "deals": rows("SELECT * FROM deals ORDER BY team_id"),
        "conferences": rows("SELECT * FROM conference_summary ORDER BY median_growth DESC"),
        "playoff_field": rows("SELECT * FROM playoff_field ORDER BY season, place_in_line"),
        "bracket": rows("SELECT * FROM bracket ORDER BY season, round, game"),
        "scorecard": rows("SELECT * FROM scorecard ORDER BY conference_id, display_order, reported_rank"),
        "head_to_head": rows("SELECT * FROM head_to_head ORDER BY team_a, team_b"),
        "game_day": rows(
            "SELECT * FROM game_day ORDER BY report_date, report_time_et IS NULL, report_time_et"
        ),
    }
    BUILD.mkdir(exist_ok=True)
    (BUILD / "league.json").write_text(json.dumps(league, separators=(",", ":")), encoding="utf-8")
    return league


def build(path=BUILD / "league.db"):
    """Create the database from scratch, so a rerun always gives the same answer."""
    if path != ":memory:":
        BUILD.mkdir(exist_ok=True)
        Path(path).unlink(missing_ok=True)
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript(sql("01_schema"))
    with db:  # one transaction: either everything loads or nothing does
        counts = {t: load(db, t) for t in TABLES}
    for step in STEPS:
        db.executescript(sql(step))
    check(db)
    return db, counts


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--show", type=int, default=0, metavar="N")
    n = args.parse_args().show
    database, loaded = build()
    result = export(database)
    print("Loaded", ", ".join(f"{v} {k}" for k, v in loaded.items()))
    print(f"Checks passed. {len(result['standings'])} teams ranked.")
    for r in result["standings"][:n]:
        print(
            f"{r['league_rank']:>3}  {r['name']:<20}{r['growth_margin']:>+7.1f} vs conference {r['growth_past_year']:>+8.1f}% growth  {r['streak']}"
        )
