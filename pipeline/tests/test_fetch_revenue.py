"""Reading quarters out of SEC filings."""

import unittest

import fetch_revenue


def fact(start, end, millions, filed):
    return {"start": start, "end": end, "val": millions * 1_000_000, "filed": filed}


class RevenueTest(unittest.TestCase):
    FACTS = [
        fact("2025-01-01", "2025-03-31", 10, "2025-05-01"),
        fact("2025-04-01", "2025-06-30", 11, "2025-08-01"),
        fact("2025-01-01", "2025-06-30", 21, "2025-08-01"),
        fact("2025-07-01", "2025-09-30", 12, "2025-11-01"),
        fact("2025-01-01", "2025-09-30", 33, "2025-11-01"),
        fact("2025-01-01", "2025-12-31", 47, "2026-02-15"),
    ]

    def test_fourth_quarter_is_the_year_minus_nine_months(self):
        self.assertEqual(
            fetch_revenue.quarterly(self.FACTS),
            {"2025-03-31": 10, "2025-06-30": 11, "2025-09-30": 12, "2025-12-31": 14},
        )

    def test_a_later_filing_replaces_an_earlier_one(self):
        restated = self.FACTS + [fact("2025-04-01", "2025-06-30", 11.5, "2026-08-01")]
        self.assertEqual(fetch_revenue.quarterly(restated)["2025-06-30"], 11.5)

    def test_picks_the_tag_that_agrees_with_the_file(self):
        gross = [{**f, "val": f["val"] * 2} for f in self.FACTS]
        company = {
            "facts": {
                "us-gaap": {
                    "RevenuesNetOfInterestExpense": {"units": {"USD": self.FACTS}},
                    "Revenues": {"units": {"USD": gross}},
                }
            }
        }
        known = {"2025-03-31": 10, "2025-06-30": 11, "2025-09-30": 12}
        self.assertEqual(fetch_revenue.best_tag(known, company)[2], "RevenuesNetOfInterestExpense")


if __name__ == "__main__":
    unittest.main()
