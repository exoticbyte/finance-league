import { teamPalette } from "../lib/color.js";
import { roleCode, titleCaseRole } from "./roles.js";

// The league: 96 teams in 12 conferences, read from the data block in the page.
// docs/data.md describes every field.
export const league = JSON.parse(document.getElementById("data").textContent);

export const conferences = league.conferences;

const growth = (now, before) => (100 * (now - before)) / before;

/** A win is a quarter with more revenue than the one before it. The first has nothing to beat. */
const resultsOf = (revenues) =>
  revenues.map((revenue, index) => {
    if (!index) return "";
    return revenue > revenues[index - 1] ? "W" : "L";
  });

const streakOf = (results) => {
  const latest = results.at(-1);
  const start = results.findLastIndex((result) => result !== latest);
  return latest + (results.length - 1 - start);
};

/**
 * Works out a team's numbers from its quarters. It takes five of them to compare
 * with a year earlier, so a team with fewer isn't ranked and has no stats.
 *
 * SQL has already done this for every quarter in the database, and its answer is
 * used whenever it covers the latest one. The sums here are for a result that has
 * come in since.
 */
export const calculateStats = (team) => {
  const revenues = team.quarters.map((quarter) => quarter.revenue);
  team.results = resultsOf(revenues);
  team.stats = null;
  if (revenues.length < 5) return;
  const latest = team.quarters.at(-1);
  team.stats = {
    quarterEnd: latest.end,
    revenue: latest.revenue,
    yearGrowth: growth(latest.revenue, revenues.at(-5)),
    quarterGrowth: growth(latest.revenue, revenues.at(-2)),
    form: team.results.slice(-5),
    streak: streakOf(team.results),
    wins: team.results.filter((result) => result === "W").length,
    ...(team.result?.quarterEnd === latest.end ? team.result : {}),
  };
};

// Turns a slug into a number, so each team always gets the same crest pattern.
const seedFrom = (text) => {
  let seed = 7;
  for (const character of text) seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
  return seed;
};

const withRole = (person) => ({
  ...person,
  role: titleCaseRole(person.role),
  code: roleCode(person.role),
});

const prepareTeam = (record) => {
  const team = {
    moves: [],
    setbacks: [],
    plans: [],
    quarters: [],
    ...record,
    code: record.code || record.ticker,
    seed: seedFrom(record.slug),
    palette: teamPalette(record.color),
    people: record.people.map(withRole),
  };
  team.moves = team.moves.map(withRole);
  calculateStats(team);
  return team;
};

export const teams = league.teams.map(prepareTeam);

const teamsBySlug = new Map(teams.map((team) => [team.slug, team]));
const conferencesBySlug = new Map(conferences.map((conference) => [conference.slug, conference]));

export const teamBySlug = (slug) => teamsBySlug.get(slug);
export const conferenceBySlug = (slug) => conferencesBySlug.get(slug);

const SHORT_NAMES = {
  wealth: "Wealth",
  private: "Private Equity",
  exchanges: "Exchanges",
  data: "Ratings",
};

/** For places where the full name is too long: a button, a table row. */
export const shortName = ({ slug, name }) => SHORT_NAMES[slug] || name;

export const divisions = [...new Set(conferences.map((conference) => conference.division))];

const DIVISION_COLORS = ["#74a9ff", "#f5bd4f", "#c09bff"];

/** For a style attribute. */
export const divisionColor = (division) => `--division:${DIVISION_COLORS[divisions.indexOf(division)]}`;

export const conferencesIn = (division) =>
  conferences.filter((conference) => conference.division === division);

/** Ranked teams first, then the rest by yearly revenue. */
export const conferenceOrder = (conference) => {
  const yearly = (team) => team.annualRevenue?.revenue ?? 0;
  const unranked = conference.teams.filter((team) => !team.stats);
  unranked.sort((a, b) => yearly(b) - yearly(a) || a.name.localeCompare(b.name));
  return [...conference.ranked, ...unranked];
};

export const medianOf = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

export const FAMOUS_RIVALRIES = [
  ["visa", "mastercard"],
  ["goldman-sachs", "morgan-stanley"],
  ["coinbase", "robinhood"],
  ["blackstone", "kkr"],
  ["jpmorgan", "bank-of-america"],
  ["sp-global", "moodys"],
  ["progressive", "allstate"],
  ["ice", "nasdaq"],
];
