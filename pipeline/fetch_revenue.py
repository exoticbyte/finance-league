"""Pull quarterly revenue straight from the SEC and compare it with revenue.csv.

    python pipeline/fetch_revenue.py jpmorgan visa     compare two teams
    python pipeline/fetch_revenue.py                   compare every public team
    python pipeline/fetch_revenue.py --apply           also add new quarters to revenue.csv

Companies tag revenue in different ways, so the script tries each tag and keeps the one that
agrees with the quarters already on file. If none agrees, it says so and changes nothing.
"""

import argparse
import csv
from datetime import date

from sec import DATA, SecError, get, listed_teams, read_csv

TAGS = [
    "RevenuesNetOfInterestExpense",
    "Revenues",
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "RevenueFromContractWithCustomerIncludingAssessedTax",
]
MIN_MATCHES = 3  # quarters that must agree before a tag is trusted
TOLERANCE = 0.005  # half a percent, which covers rounding


def days(fact):
    return (date.fromisoformat(fact["end"]) - date.fromisoformat(fact["start"])).days + 1


def quarterly(facts):
    """Turn one tag's facts into {quarter end: revenue in millions}.

    Filings mix three-month, nine-month and full-year figures, and later filings restate earlier
    ones. Companies rarely report the fourth quarter alone, so it is the full year minus nine months.
    """
    newest = {}
    for fact in sorted((f for f in facts if "start" in f), key=lambda f: f["filed"]):
        newest[fact["start"], fact["end"]] = fact  # a later filing replaces an earlier one
    result = {f["end"]: f["val"] / 1e6 for f in newest.values() if 80 <= days(f) <= 100}
    years = [f for f in newest.values() if 350 <= days(f) <= 380]
    nine_months = {f["start"]: f for f in newest.values() if 260 <= days(f) <= 285}
    for year in years:
        first_nine = nine_months.get(year["start"])
        if year["end"] not in result and first_nine:
            result[year["end"]] = (year["val"] - first_nine["val"]) / 1e6
    return result


def compare(known, fetched):
    """Count quarters on both lists that agree, and list the ones that don't."""
    shared = sorted(set(known) & set(fetched))
    wrong = [q for q in shared if abs(fetched[q] - known[q]) > TOLERANCE * abs(known[q])]
    return len(shared) - len(wrong), wrong


def best_tag(known, company_facts):
    """Pick the tag that agrees with the most quarters on file."""
    tagged = company_facts.get("facts", {}).get("us-gaap", {})
    choices = []
    for tag in TAGS:
        facts = tagged.get(tag, {}).get("units", {}).get("USD")
        if facts:
            series = quarterly(facts)
            matches, wrong = compare(known, series)
            choices.append((matches, -len(wrong), tag, series, wrong))
    return max(choices, key=lambda c: c[:2], default=None)


def new_quarters(team, known):
    """Compare one team with the SEC, print the result, and return the quarters not on file yet."""
    slug = team["team_id"]
    try:
        company_facts = get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{team['cik']:010d}.json")
    except SecError as error:
        print(f"{slug:<22}{error}")
        return []
    choice = best_tag(known, company_facts)
    if choice is None or choice[0] < MIN_MATCHES:
        print(f"{slug:<22}no tag agrees with the figures on file, check by hand")
        return []
    matches, _, tag, series, wrong = choice
    new = {quarter: value for quarter, value in series.items() if quarter > max(known)}
    print(f"{slug:<22}{matches} match, {len(wrong)} differ, {len(new)} new   {tag}")
    for quarter in wrong:
        print(f"    {quarter}  on file {known[quarter]:,.1f}   SEC {series[quarter]:,.1f}")
    # The last column, a one-time profit that hides the real growth, is filled in by hand.
    return [(slug, quarter, round(value, 1), "") for quarter, value in sorted(new.items())]


def main():
    parser = argparse.ArgumentParser(description="Compare revenue.csv with the SEC")
    parser.add_argument("teams", nargs="*", help="team ids, such as jpmorgan")
    parser.add_argument("--apply", action="store_true", help="add new quarters to revenue.csv")
    args = parser.parse_args()

    on_file = {}
    for row in read_csv("revenue.csv"):
        on_file.setdefault(row["team_id"], {})[row["quarter_end"]] = float(row["revenue_musd"])
    wanted = [
        t
        for t in listed_teams()
        if t["team_id"] in on_file and (not args.teams or t["team_id"] in args.teams)
    ]
    added = [row for team in wanted for row in new_quarters(team, on_file[team["team_id"]])]

    if added and args.apply:
        with open(DATA / "revenue.csv", "a", newline="", encoding="utf-8") as file:
            csv.writer(file, lineterminator="\n").writerows(added)
        print(f"Added {len(added)} quarters. Run pipeline.py to check and rebuild.")
    elif added:
        print(f"{len(added)} new quarters found. Run again with --apply to add them.")


if __name__ == "__main__":
    main()
