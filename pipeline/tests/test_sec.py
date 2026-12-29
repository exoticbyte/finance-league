"""Asking the SEC for data, with the network replaced by a stand-in."""

import io
import json
import os
import unittest
import urllib.error
from unittest import mock

import fetch_headlines
import sec


class SecTest(unittest.TestCase):
    def setUp(self):
        for patch in (
            mock.patch.object(sec, "WAIT", 0),
            mock.patch.dict(os.environ, SEC_USER_AGENT="Test test@example.com"),
        ):
            patch.start()
            self.addCleanup(patch.stop)

    def answer(self, reply):
        """Make the next request return this text, or raise this error."""
        effect = (
            {"side_effect": reply}
            if isinstance(reply, Exception)
            else {"return_value": io.BytesIO(reply.encode())}
        )
        patch = mock.patch("urllib.request.urlopen", **effect)
        self.addCleanup(patch.stop)
        return patch.start()

    def test_every_kind_of_failure_becomes_one_error(self):
        failures = [
            urllib.error.HTTPError("https://data.sec.gov", 403, "Forbidden", {}, None),
            urllib.error.URLError("no connection"),
            TimeoutError("too slow"),
            "<html>Down for maintenance</html>",
        ]
        for failure in failures:
            self.answer(failure)
            with self.subTest(failure), self.assertRaises(sec.SecError):
                sec.get("https://data.sec.gov")

    def test_says_who_is_calling(self):
        request = self.answer("{}")
        sec.get("https://data.sec.gov")
        self.assertEqual(request.call_args[0][0].get_header("User-agent"), "Test test@example.com")

    def test_every_listed_team_gets_its_number(self):
        tickers = [team["ticker"].replace(".", "-") for team in sec.read_csv("teams.csv") if team["ticker"]]
        self.answer(json.dumps({i: {"ticker": ticker, "cik_str": i} for i, ticker in enumerate(tickers)}))
        teams = sec.listed_teams()
        self.assertEqual(len(teams), len(tickers))
        self.assertIn("BRK.B", [team["ticker"] for team in teams])  # the SEC writes it BRK-B

    def test_one_company_failing_does_not_stop_the_others(self):
        empty = {
            "filings": {
                "recent": dict.fromkeys(
                    ["form", "filingDate", "items", "accessionNumber", "primaryDocument"], []
                )
            }
        }
        teams = [
            {"team_id": "visa", "name": "Visa", "cik": 1},
            {"team_id": "chime", "name": "Chime", "cik": 2},
        ]
        with mock.patch.object(fetch_headlines, "get", side_effect=[sec.SecError("down"), empty]):
            self.assertEqual(fetch_headlines.read_filings(teams, "2026-01-01"), ([], 1))


if __name__ == "__main__":
    unittest.main()
