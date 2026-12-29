import assert from "node:assert/strict";
import { test } from "node:test";
import { luminance, teamPalette } from "../../site/src/lib/color.js";
import { easternTime, isDay, shiftDay } from "../../site/src/lib/dates.js";
import {
  formatMoney,
  formatPercent,
  formatPoints,
  formatQuarter,
  ordinal,
  plural,
  shiftQuarter,
} from "../../site/src/lib/format.js";
import { titleCaseRole, roleCode } from "../../site/src/data/roles.js";
import { teams } from "../../site/src/data/league.js";

test("money", () => {
  assert.equal(formatMoney(50170), "$50.17B");
  assert.equal(formatMoney(657), "$657M");
  assert.equal(formatMoney(-120), "−$120M");
  assert.equal(formatMoney(999.7), "$1.00B"); // not "$1000M"
});

test("percentages and points carry their sign", () => {
  assert.equal(formatPercent(8.14), "+8.1%");
  assert.equal(formatPercent(-0.04), "0.0%"); // never "−0.0%"
  assert.equal(formatPoints(-20), "−20.0");
});

test("quarters", () => {
  assert.equal(formatQuarter("2026-09-30"), "Q3 2026");
  assert.equal(formatQuarter("2026-09-30", true), "Q3 ’26");
  assert.equal(shiftQuarter("Q1 2026", -1), "Q4 2025");
  assert.equal(shiftQuarter("Q3 2026", 2), "Q1 2027");
});

test("small words", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 102].map(ordinal), [
    "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "102nd",
  ]); // prettier-ignore
  assert.equal(plural(1, "team"), "1 team");
  assert.equal(plural(2, "story", "stories"), "2 stories");
});

test("dates", () => {
  assert.ok(isDay("2026-12-23"));
  assert.ok(!isDay("2026-13-01"));
  assert.ok(!isDay("soon"));
  assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
  // 1:30 AM in London is still the evening before in New York
  assert.deepEqual(easternTime(new Date("2026-12-24T01:30:00Z")), {
    day: "2026-12-23",
    minutes: 20 * 60 + 30,
  });
});

test("job titles", () => {
  assert.equal(titleCaseRole("finance chief"), "Chief Financial Officer");
  assert.equal(
    titleCaseRole("founder, chairman and chief executive"),
    "Founder, Chairman and Chief Executive Officer",
  );
  assert.equal(roleCode("Founder, chairman and chief executive"), "CEO");
  assert.notEqual(roleCode("Chief executive of asset management"), "CEO");
});

const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

test("every team's color leaves its text readable", () => {
  for (const { slug, color } of teams) {
    const { fill, ink, bright } = teamPalette(color);
    assert.ok(contrast(fill, ink) >= 4.5, `${slug}: ink on its color, ${contrast(fill, ink).toFixed(1)}`);
    assert.ok(contrast(bright, "#0a0b0d") >= 3, `${slug}: its bright shade on the page`);
  }
});
