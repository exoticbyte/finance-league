"""Refresh the headlines on the public website.

    python pipeline/fetch_headlines.py

Each headline is one of a company's own 8-Ks, the filing the SEC requires within four business
days of a major event. They are merged into site/live.json, which the page reads every few minutes.
Stories already in the file, including ones added by hand, stay until they are 90 days old.

New quarterly results take another route: fetch_revenue.py --apply adds them to revenue.csv, and the
whole site is rebuilt from that.
"""

import json
from datetime import date, datetime, timedelta, timezone

from sec import SecError, get, listed_teams
from site_data import ROOT

LIVE = ROOT / "site" / "live.json"
KEEP_DAYS = 90

# What each 8-K item number means, most important first. A filing often has several, and its first
# match here writes the headline. Routine items (exhibits, other events) are left out on purpose.
ITEMS = {
    "1.03": ("news", "files for bankruptcy or receivership"),
    "4.02": ("news", "says past financial statements can’t be relied on"),
    "5.01": ("news", "changes control"),
    "1.05": ("news", "reports a major cybersecurity incident"),
    "2.01": ("news", "completes a purchase or sale"),
    "5.02": ("move", "announces a change in directors or senior leaders"),
    "2.05": ("news", "plans layoffs or closures"),
    "2.06": ("news", "writes down an asset"),
    "2.02": ("news", "reports results"),
    "1.01": ("news", "signs a major agreement"),
    "1.02": ("news", "ends a major agreement"),
}


def filing_news(team, submissions, since):
    """Turn one company's recent 8-Ks into headlines, one per filing."""
    recent = submissions["filings"]["recent"]
    columns = ("form", "filingDate", "items", "accessionNumber", "primaryDocument")
    found = []
    for form, day, items, number, document in zip(*(recent[column] for column in columns), strict=True):
        filed_items = items.split(",")
        item = next((item for item in ITEMS if item in filed_items), None)
        if form != "8-K" or day < since or item is None:
            continue
        kind, what = ITEMS[item]
        found.append(
            {
                "id": f"{team['team_id']}-{number}",
                "slug": team["team_id"],
                "date": day,
                "added": day,
                "kind": kind,
                "title": f"{team['name']} {what}",
                "source": "SEC Filing",
                "url": f"https://www.sec.gov/Archives/edgar/data/{team['cik']}/{number.replace('-', '')}/{document}",
            }
        )
    return found


def merge_news(saved, new, since):
    """Keep the saved stories, add new filings, drop old ones. Newest first, one entry per link."""
    by_url = {story["url"]: story for story in [*new, *saved] if story.get("url") and story["date"] >= since}
    return sorted(by_url.values(), key=lambda story: (story["date"], story["title"]), reverse=True)


def read_filings(teams, since):
    """Every team's recent filings, and how many teams the SEC answered for."""
    news, answered = [], 0
    for team in teams:
        try:
            submissions = get(f"https://data.sec.gov/submissions/CIK{team['cik']:010d}.json")
        except SecError as error:
            print(f"{team['team_id']}: {error}")  # one company failing shouldn't stop the others
            continue
        news += filing_news(team, submissions, since)
        answered += 1
    return news, answered


def main():
    live = json.loads(LIVE.read_text(encoding="utf-8"))
    since = (date.today() - timedelta(days=KEEP_DAYS)).isoformat()
    news, answered = read_filings(listed_teams(), since)
    live["headlines"] = merge_news(live["headlines"], news, since)
    if answered:  # the page shows this time, so it only moves after a real check
        now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        live["pulse"] = [{"id": "news", "at": now, "teams": answered}]
    LIVE.write_text(json.dumps(live, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(live['headlines'])} headlines, from {answered} teams")


if __name__ == "__main__":
    main()
