"""Combine the results from SQL with the written content into the one JSON block the website reads.

    league.json (from pipeline.py)   revenue, standings, playoffs, scorecards, report dates
    content/                         stories, lineups, links and colors, one file per team

Names here use camelCase because JavaScript reads them. docs/data.md describes every field.
"""

import json
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).parent.parent
CONTENT = ROOT / "content"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def without_blanks(record):
    """Drop empty fields, so a missing value is simply absent."""
    return {key: value for key, value in record.items() if value not in (None, "", [], {})}


def group(rows, key):
    groups = defaultdict(list)
    for row in rows:
        groups[row[key]].append(row)
    return groups


def team_entry(team, content, revenue, standing):
    """One team: who it is, its quarters, its place, and everything written about it."""
    result = standing and {
        "quarterEnd": standing["quarter_end"],
        "yearGrowth": round(standing["growth_past_year"], 6),
        "quarterGrowth": round(standing["growth_vs_last_quarter"], 6),
        "streak": standing["streak"],
        "wins": standing["wins"],
    }
    return without_blanks(
        {
            "slug": team["team_id"],
            "name": team["name"],
            "ticker": team["ticker"],
            "conference": team["conference_id"],
            "headquarters": team["headquarters"],
            "revenueSource": team["revenue_source"],
            "quarters": [
                without_blanks(
                    {"end": q["quarter_end"], "revenue": q["revenue_musd"], "profit": q["profit_musd"]}
                )
                for q in revenue
            ],
            "result": result,
            **content,
        }
    )


def conference_entry(conference, content):
    return {
        "slug": conference["conference_id"],
        "name": conference["name"],
        "division": conference["division"],
        **content,
    }


def bracket_team(row):
    return {
        "team": row["team_id"],
        "margin": row["growth_margin"],
        "quarterMargin": row["last_quarter_margin"],
        "winMargin": row["win_margin"],
        "seed": row["seed"],
        "isLeader": bool(row["auto_bid"]),
    }


def brackets(league):
    """{season: {field, rounds, firstOut}}. Games refer to teams by seed."""
    games = group(league["bracket"], "season")
    found = {}
    for season, rows in group(league["playoff_field"], "season").items():
        rounds = group(sorted(games[season], key=lambda g: (g["round"], g["game"])), "round")
        found[season] = {
            "field": [
                bracket_team(r) for r in sorted((r for r in rows if r["seed"]), key=lambda r: r["seed"])
            ],
            "firstOut": [bracket_team(r) for r in rows if not r["seed"]],
            "rounds": [
                [
                    {
                        "seedA": g["seed_a"],
                        "seedB": g["seed_b"],
                        "pointsA": g["points_a"],
                        "pointsB": g["points_b"],
                        "winner": g["winner"],
                    }
                    for g in rounds[number]
                ]
                for number in sorted(rounds)
            ],
        }
    return found


def head_to_head(league):
    """Categories won against every other ranked team, one digit each, in the order given."""
    order = [s["team_id"] for s in league["standings"]]
    won = {(r["team_a"], r["team_b"]): r["categories_won"] for r in league["head_to_head"]}
    return {"order": order, "wins": {a: "".join(str(won.get((a, b), 0)) for b in order) for a in order}}


SCORECARD_NOTES = {"insurance": "Property and Casualty"}


def quarter_name(day):
    ended = date.fromisoformat(day)
    return f"Q{(ended.month + 2) // 3} {ended.year}"


def scorecards(league):
    found = {}
    for conference, rows in group(league["scorecard"], "conference_id").items():
        columns, teams = {}, defaultdict(lambda: {"metrics": {}})
        for r in rows:
            columns[r["metric"]] = {"key": r["metric"], "name": r["label"], "better": r["better"]}
            teams[r["team_id"]]["source"] = r["source_url"]
            teams[r["team_id"]]["metrics"][r["metric"]] = without_blanks(
                {
                    "reported": r["reported"],
                    "reportedRank": r["reported_rank"],
                    "adjusted": r["adjusted"],
                    "adjustedRank": r["adjusted_rank"],
                }
            )
        found[conference] = without_blanks(
            {
                "quarter": quarter_name(max(r["quarter_end"] for r in rows)),
                "note": SCORECARD_NOTES.get(conference),
                "columns": list(columns.values()),
                "teams": dict(teams),
            }
        )
    return found


def report_schedule(league):
    return [
        without_blanks(
            {
                "team": r["team_id"],
                "day": r["report_date"],
                "time": r["report_time_et"],
                "source": r["source_url"],
                "after": r["last_quarter"],
                "line": r["line"],
                "yearAgo": r["year_earlier"],
                "yearAgoResult": r["year_earlier_result"],
                "yearAgoQuarter": r["year_earlier_quarter"],
            }
        )
        for r in league["game_day"]
    ]


def adjustments(league):
    """What doesn't count toward growth: figures without it, purchases, and investment-driven teams."""
    counted = defaultdict(dict)
    for r in league["counted_growth"]:
        counted[r["team_id"]][r["quarter_end"]] = {
            "growth": r["growth_percent"],
            "kind": r["kind"],
            "leftOut": r["left_out"],
            "basis": r["basis"],
            "movedQuarter": bool(r["moved_quarter"]),
            "source": r["source_url"],
        }
    return {
        "counted": counted,
        "deals": {
            team: [{"name": d["bought"], "closed": d["closed"], "source": d["source_url"]} for d in rows]
            for team, rows in group(league["deals"], "team_id").items()
        },
        "investmentDriven": {r["team_id"]: r["source_url"] for r in league["investment_revenue"]},
    }


def combine(league, built_on=None):
    revenue = group(league["revenue"], "team_id")
    standings = {s["team_id"]: s for s in league["standings"]}
    conference_content = read_json(CONTENT / "conferences.json")
    return {
        "builtOn": built_on or date.today().isoformat(),
        "conferences": [
            conference_entry(c, conference_content[c["conference_id"]]) for c in league["all_conferences"]
        ],
        "teams": [
            team_entry(
                t,
                read_json(CONTENT / "teams" / f"{t['team_id']}.json"),
                revenue[t["team_id"]],
                standings.get(t["team_id"]),
            )
            for t in league["teams"]
        ],
        "waysToEarn": read_json(CONTENT / "ways-to-earn.json"),
        "brackets": brackets(league),
        "headToHead": head_to_head(league),
        "scorecards": scorecards(league),
        "reportSchedule": report_schedule(league),
        "adjustments": adjustments(league),
        "sources": read_json(CONTENT / "sources.json"),
        "legal": read_json(CONTENT / "legal.json"),
    }


if __name__ == "__main__":
    output = ROOT / "build" / "site-data.json"
    output.parent.mkdir(exist_ok=True)
    data = combine(read_json(ROOT / "build" / "league.json"))
    output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(data['teams'])} teams written to {output.relative_to(ROOT)}")
