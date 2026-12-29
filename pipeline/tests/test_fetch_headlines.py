"""Turning SEC filings into headlines."""

import unittest

import fetch_headlines

TEAM = {"team_id": "visa", "name": "Visa", "ticker": "V", "cik": 1403161}


def submissions(*filings):
    keys = ["form", "filingDate", "items", "accessionNumber", "primaryDocument"]
    return {"filings": {"recent": {k: [f[i] for f in filings] for i, k in enumerate(keys)}}}


class HeadlinesTest(unittest.TestCase):
    def test_filing_becomes_one_headline_led_by_its_most_important_item(self):
        news = fetch_headlines.filing_news(
            TEAM,
            submissions(
                ("8-K", "2026-12-20", "2.02,5.02,9.01", "0001403161-26-000099", "v.htm"),
                ("10-Q", "2026-12-20", "", "0001403161-26-000098", "q.htm"),  # not an 8-K
                ("8-K", "2026-12-19", "8.01,9.01", "0001403161-26-000097", "o.htm"),  # routine
                ("8-K", "2026-01-02", "5.02", "0001403161-26-000001", "x.htm"),
            ),
            "2026-10-01",
        )  # too old
        self.assertEqual(len(news), 1)
        self.assertEqual(
            (news[0]["kind"], news[0]["title"]),
            ("move", "Visa announces a change in directors or senior leaders"),
        )
        self.assertEqual(
            news[0]["url"], "https://www.sec.gov/Archives/edgar/data/1403161/000140316126000099/v.htm"
        )

    def test_merge_keeps_one_entry_per_link_newest_first_and_drops_old(self):
        def story(url, day, title="A"):
            return {"url": url, "date": day, "title": title}

        merged = fetch_headlines.merge_news(
            [story("a", "2026-12-01", "Edited"), story("b", "2026-01-01")],
            [story("a", "2026-12-01"), story("c", "2026-12-05")],
            "2026-10-01",
        )
        self.assertEqual([(n["url"], n["title"]) for n in merged], [("c", "A"), ("a", "Edited")])


if __name__ == "__main__":
    unittest.main()
