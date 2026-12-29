// Everything that arrives after the page is built comes from outside, so none of it is trusted.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { teamBySlug } from "../../site/src/data/league.js";
import { UPDATES } from "../../site/src/data/live-updates.js";
import { cleanNews } from "../../site/src/data/news.js";
import { rankTeams } from "../../site/src/data/ranking.js";
import { parseFilter } from "../../site/src/app/search/parse-filter.js";
import { parseQuotes, quoteFor, storeQuotes } from "../../site/src/market/quotes.js";

rankTeams();
mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-20T15:00:00Z") });

const source = "https://example.com/filing";
const team = teamBySlug("visa");

test("a result counts only when it is the next quarter and a believable size", () => {
  const { results } = UPDATES;
  const count = team.quarters.length;
  const { revenue } = team.quarters.at(-1);
  results([{ slug: "visa", end: "2027-03-31", rev: revenue, url: source }]); // not over yet
  results([{ slug: "visa", end: "2026-12-31", rev: revenue * 50, url: source }]); // a units mistake
  results([{ slug: "visa", end: "2026-12-31", rev: revenue, url: "javascript:alert(1)" }]);
  results([{ slug: "nobody", end: "2026-12-31", rev: 1, url: source }, null, 7]);
  assert.equal(team.quarters.length, count);
  results([{ slug: "visa", end: "2026-12-31", rev: revenue * 1.04, url: source }]);
  assert.equal(team.quarters.length, count + 1);
  assert.equal(team.stats.quarterEnd, "2026-12-31");
});

test("leaders need a name, a role and a real link", () => {
  const before = team.people;
  UPDATES.leaders([
    { slug: "visa", checked: "2027-01-19", people: [{ name: "A", role: "Chief executive", url: "ftp://x" }] },
  ]);
  assert.equal(team.people, before);
});

test("news without a team or a date is dropped, and an unsafe link is removed", () => {
  const story = {
    id: "1",
    slug: "visa",
    date: "2027-01-19",
    kind: "news",
    title: "T",
    source: "S",
    url: source,
  };
  assert.equal(cleanNews([story]).length, 1);
  assert.equal(cleanNews([{ ...story, slug: "nobody" }]).length, 0);
  assert.equal(cleanNews([{ ...story, url: "javascript:alert(1)" }])[0].url, "");
  assert.equal(cleanNews([{ ...story, date: "yesterday" }]).length, 0);
  assert.equal(cleanNews([{ ...story, url: "https://www.tipranks.com/news/visa" }]).length, 0);
});

test("a quote has to be for the same company, in dollars", () => {
  const row = {
    symbol: "V",
    name: "Visa Inc.",
    currency: "USD",
    close: "332.1",
    percent_change: "1.5",
    timestamp: 1,
  };
  storeQuotes([{ ...row, name: "Vanilla Holdings" }], [team]);
  storeQuotes([{ ...row, currency: "EUR" }], [team]);
  assert.equal(quoteFor(team), null);
  storeQuotes([row], [team]);
  assert.equal(quoteFor(team).price, 332.1);
  assert.equal(quoteFor(team).quotedAt, 1000);
});

test("a broken reply is no quotes, not a crash", () => {
  for (const reply of [null, undefined, "", {}, { content: [{ type: "text", text: "{oops" }] }]) {
    assert.deepEqual(parseQuotes(reply), []);
  }
});

test("filters in plain words", () => {
  const read = (text) => {
    const found = parseFilter(text);
    return found && [found.filter.ranges, found.filter.conferences];
  };
  assert.deepEqual(read("fintech growing over 10%"), [{ yearGrowth: [10, null] }, ["fintech"]]);
  assert.deepEqual(read("revenue above $5b"), [{ revenue: [5000, null] }, []]);
  assert.equal(read("jpmorgan"), null);
});
