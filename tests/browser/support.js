// Opens the site the same way every time: a fixed clock, no outside requests, and a club or
// share prices when a test asks for them.
import { test as base, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

export const data = JSON.parse(readFileSync("build/site-data.json", "utf8"));

export const NOW = new Date("2026-12-23T10:30:00-05:00"); // a Wednesday, market open

const savedClub = () => ({
  v: 1,
  m: true,
  j: "2026-12-01",
  at: NOW.getTime() - 60_000,
  name: "Test Club",
  c: "#0b5fd8",
  s: 1,
  e: 2,
  pos: "Analyst",
  coins: 5200,
  won: 3000,
  log: [{ d: "2026-12-22", t: "Daily Pay", a: 50 }],
  day: "2026-12-22",
  run: 4,
  best: 6,
  calls: [
    ["jpmorgan", "px", { line: 231, due: "2026-12-22", done: "2026-12-22", ok: true, end: 240 }],
    ["coinbase", "rev", { after: "2026-06-30", done: "2026-11-02", ok: false, end: 1100 }],
    ["visa", "rev", { after: "2026-09-30", why: "Holiday spending", tag: "Spending" }],
  ].map(([t, k, rest], index) => ({
    id: `c${index}`,
    t,
    k,
    dir: "W",
    stake: 50,
    x: 2,
    at: NOW.getTime() - (index + 1) * 864e5,
    ...rest,
  })),
  draft: {},
  cap: "",
  five: null,
  fives: [{ d: "2026-12-18", stake: 50, x: 2, you: 1.2, spy: 0.4, n: 2, tb: [] }],
  f: ["visa", "jpmorgan", "coinbase"],
  seen: Object.fromEntries(
    data.teams
      .slice(0, 30)
      .map(({ slug }, index) => [slug, `2026-12-${String(12 + (index % 9)).padStart(2, "0")}`]),
  ),
});

const savedQuotes = () => ({
  px: Object.fromEntries(
    data.teams
      .filter((team) => team.ticker && !team.soldTo)
      .map(({ ticker }, index) => [
        ticker,
        {
          price: 40 + index * 7.31,
          change: ((index * 37) % 80) / 10 - 4,
          low: 30 + index * 5,
          high: 60 + index * 8,
          quotedAt: NOW.getTime() - 60_000,
          receivedAt: NOW.getTime() - 60_000,
        },
      ]),
  ),
});

/** Goes to a page and waits until the visit has settled. */
export const visit = async (page, route) => {
  await page.evaluate((hash) => (location.hash = hash), route);
  await page.waitForTimeout(120);
};

export const test = base.extend({
  // Which saved things this visitor has: test.use({ saved: { club: true, quotes: true } })
  saved: [{}, { option: true }],

  // Problems the page reported. Every test fails if there are any at the end.
  problems: async ({}, use) => {
    const problems = [];
    await use(problems);
    expect(problems).toEqual([]);
  },

  site: async ({ page, saved, problems }, use) => {
    page.on("pageerror", (error) => problems.push(error.stack || error.message));
    page.on("console", (message) => {
      const isOurs = !/tradingview|Failed to load resource/.test(message.text());
      if (message.type() === "error" && isOurs) problems.push(message.text());
    });
    await page.route(/tradingview/, (route) => route.abort());
    await page.clock.setFixedTime(NOW);
    const store = {
      "fl-intro": 1,
      ...(saved.club && { "fl-club": savedClub(), "dc-follow": savedClub().f }),
      ...(saved.quotes && { "fl-quotes": savedQuotes() }),
      ...saved.store,
    };
    await page.addInitScript((entries) => {
      if (sessionStorage.getItem("ready")) return; // keep what the test itself changed after a reload
      sessionStorage.setItem("ready", "1");
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
    }, store);
    await page.goto("/");
    await page.waitForSelector("#main h1", { state: "attached" });
    await use(page);
  },
});

export { expect };
