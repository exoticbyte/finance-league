"""Talking to the SEC, which publishes every company's filings free and without a key:
https://www.sec.gov/search-filings/edgar-application-programming-interfaces

It asks every program to say who is calling, so set your name and email first:

    Windows:  set SEC_USER_AGENT=Your Name you@example.com
    Mac:      export SEC_USER_AGENT="Your Name you@example.com"
"""

import csv
import json
import os
import time
import urllib.request
from pathlib import Path

DATA = Path(__file__).parent / "data"
WAIT = 0.15  # seconds before each request, which stays well under the SEC's ten a second


class SecError(Exception):
    """The SEC didn't answer, or answered with something that isn't data."""


def get(url):
    agent = os.environ.get("SEC_USER_AGENT")
    if not agent:
        raise SystemExit(
            "Set SEC_USER_AGENT to your name and email first. The top of pipeline/sec.py shows how."
        )
    time.sleep(WAIT)
    try:
        with urllib.request.urlopen(
            urllib.request.Request(url, headers={"User-Agent": agent}), timeout=30
        ) as reply:
            return json.load(reply)
    except (OSError, ValueError) as error:  # no connection, a refusal, a timeout, or a page that isn't JSON
        raise SecError(f"{url}: {error}") from error


def read_csv(name):
    with open(DATA / name, newline="", encoding="utf-8") as file:
        return list(csv.DictReader(file))


def listed_teams():
    """Every public team, each with the number the SEC files it under."""
    numbers = {
        c["ticker"]: c["cik_str"] for c in get("https://www.sec.gov/files/company_tickers.json").values()
    }
    found = []
    for team in read_csv("teams.csv"):
        if not team["ticker"]:
            continue
        cik = numbers.get(team["ticker"].replace(".", "-"))
        if cik is None:
            print(f"{team['team_id']}: not in the SEC's ticker list")
        else:
            found.append({**team, "cik": cik})
    return found
