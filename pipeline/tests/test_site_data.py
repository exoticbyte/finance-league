"""Checks everything written by hand in content/, and the file the website is built from."""

import re
import unittest
from datetime import date

import pipeline
import site_data

CHAPTER_KINDS = {"founding", "deal", "listing", "crisis", "leader", "breakthrough", "milestone"}
MOVE_KINDS = {"in", "out", "up", "new"}


def is_day(text):
    try:
        return date.fromisoformat(text).isoformat() == text
    except (TypeError, ValueError):
        return False


def links(value):
    """Every web address anywhere inside a value."""
    if isinstance(value, dict):
        for key, item in value.items():
            if key in ("url", "source", "website", "jobs", "students") and isinstance(item, str) and item:
                yield item
            else:
                yield from links(item)
    elif isinstance(value, list):
        for item in value:
            yield from links(item)


class SiteDataTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        db, _ = pipeline.build(":memory:")
        cls.data = site_data.combine(pipeline.export(db))
        db.close()
        cls.teams = {team["slug"]: team for team in cls.data["teams"]}

    def test_twelve_conferences_of_eight(self):
        self.assertEqual(len(self.data["conferences"]), 12)
        for conference in self.data["conferences"]:
            members = [t for t in self.teams.values() if t["conference"] == conference["slug"]]
            self.assertEqual(len(members), 8, conference["slug"])

    def test_every_chapter_and_key_figure_links_to_its_source(self):
        bare = [
            f"{slug}: {item.get('year') or item['name']}"
            for slug, team in self.teams.items()
            for item in [*team["story"], *team["figures"]]
            if not item.get("source", {}).get("url", "").startswith("https://")
        ]
        self.assertEqual(bare, [])

    def test_every_field_is_described_in_the_docs(self):
        guide = (site_data.ROOT / "docs" / "data.md").read_text(encoding="utf-8")
        fields = set(self.data).union(*self.teams.values())
        self.assertEqual([field for field in sorted(fields) if f"`{field}`" not in guide], [])

    def test_every_content_file_belongs_to_a_team(self):
        files = {path.stem for path in (site_data.CONTENT / "teams").glob("*.json")}
        self.assertEqual(files, set(self.teams))

    def test_every_team_has_its_basics(self):
        needed = (
            "name",
            "conference",
            "headquarters",
            "color",
            "tagline",
            "summary",
            "business",
            "website",
            "founded",
            "origin",
            "knownFor",
            "rival",
            "story",
            "figures",
            "income",
            "people",
        )
        for slug, team in self.teams.items():
            self.assertEqual([field for field in needed if not team.get(field)], [], slug)
            self.assertRegex(team["color"], r"^#[0-9a-fA-F]{6}$", slug)
            self.assertTrue(1600 < team["founded"] <= date.today().year, slug)

    def test_rivals_are_real_teams_and_never_the_team_itself(self):
        for slug, team in self.teams.items():
            self.assertIn(team["rival"], self.teams, slug)
            self.assertNotEqual(team["rival"], slug)

    def test_stories_run_forward_with_one_defining_moment(self):
        for slug, team in self.teams.items():
            years = [int(chapter["year"]) for chapter in team["story"]]
            self.assertEqual(years, sorted(years), slug)
            self.assertEqual(sum(bool(chapter.get("isDefining")) for chapter in team["story"]), 1, slug)
            self.assertLessEqual({chapter["kind"] for chapter in team["story"]}, CHAPTER_KINDS, slug)

    def test_income_is_explained(self):
        for slug, team in self.teams.items():
            for stream in team["income"]:
                self.assertIn(stream["kind"], self.data["waysToEarn"], slug)

    def test_a_chapter_never_rests_on_a_bare_list(self):
        for slug, team in self.teams.items():
            for chapter in team["story"]:
                if "List_of_S%26P" in chapter["source"].get("url", ""):
                    self.assertTrue(chapter["title"].startswith("Joins the S&P"), (slug, chapter["year"]))

    def test_every_company_line_is_its_own(self):
        lines = [team["tagline"] for team in self.teams.values()]
        self.assertEqual(len(set(lines)), len(lines))
        self.assertLessEqual(max(map(len, lines)), 65)
        first_words = [line.split()[0] for line in lines]
        most_used = max(set(first_words), key=first_words.count)
        self.assertLessEqual(first_words.count(most_used), 6, most_used)

    def test_people_and_moves_have_sources(self):
        for team in self.teams.values():
            for person in team["people"]:
                self.assertTrue(person["name"] and person["role"])
                self.assertTrue(is_day(person["checked"]), person)
                self.assertTrue(person["source"].startswith("https://"), person)
            for move in team.get("moves", []):
                self.assertIn(move["kind"], MOVE_KINDS)
                self.assertTrue(is_day(move["date"]), move)

    def test_every_link_is_https(self):
        for address in links(self.data):
            self.assertTrue(address.startswith("https://") or address.startswith("#"), address)

    def test_copy_has_no_leftover_markup_or_double_spaces(self):
        def texts(value):
            if isinstance(value, str):
                yield value
            elif isinstance(value, dict):
                for item in value.values():
                    yield from texts(item)
            elif isinstance(value, list):
                for item in value:
                    yield from texts(item)

        for text in texts(self.data["teams"]):
            self.assertIsNone(re.search(r"<[a-z/]|&\w+;|\S {2,}\S|\bTODO\b", text), text)


if __name__ == "__main__":
    unittest.main()
