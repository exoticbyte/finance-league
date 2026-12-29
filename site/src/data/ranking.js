import { shiftDay } from "../lib/dates.js";
import { formatQuarter } from "../lib/format.js";
import { conferences, league, medianOf, teamBySlug, teams } from "./league.js";

// The standings. A team is measured against its own conference: its counted growth
// minus the conference's typical growth. sql/05_margins.sql does the same sum, and a
// test makes sure the two always agree.
/** Best first. Filled by rankTeams. */
export let rankedTeams = [];

/** The quarter most teams last reported, such as "Q3 2026". */
export let currentSeason = "";

export let leagueTypicalGrowth = 0;

/** True once growth figures have arrived that SQL hasn't seen. */
export let hasLiveGrowth = false;

const MARGIN_LIMIT = 20; // points, so one freak quarter can't decide the league
const FEWEST_TEAMS = 3; // a conference needs this many figures to have a typical growth

// ---- What counts ----

const { counted, deals, investmentDriven } = league.adjustments;
const liveCounted = {};

const countedFigure = (team, quarterEnd) =>
  liveCounted[team.slug]?.[quarterEnd] || counted[team.slug]?.[quarterEnd];

/** The last day of the month that many months before a quarter's end. */
const monthsBefore = (quarterEnd, months) => {
  const [year, month] = quarterEnd.split("-").map(Number);
  return new Date(Date.UTC(year, month - months, 0)).toISOString().slice(0, 10);
};

/**
 * What to leave out of a quarter's growth, or null when it all counts. A purchase
 * lifts growth until the quarter a year earlier includes it too, so it matters for
 * a little over a year. A growth of null means nobody has published the figure
 * without it, and the team stands level with its conference.
 */
const adjustmentFor = (team, quarterEnd) => {
  const previousEnd = monthsBefore(quarterEnd, 3);
  const figure = countedFigure(team, quarterEnd);
  const yearBefore = monthsBefore(quarterEnd, 15);
  const deal = deals[team.slug]?.find(
    ({ closed }) => closed <= quarterEnd && closed > shiftDay(yearBefore, 1),
  );
  const investmentSource = investmentDriven[team.slug];
  if (!figure && !deal && !investmentSource) {
    // Last quarter's one-time item still distorts this quarter's comparison with it.
    return countedFigure(team, previousEnd)?.movedQuarter ? { skipsQuarter: true } : null;
  }
  const skipsQuarter =
    !!investmentSource ||
    !!figure?.movedQuarter ||
    !!countedFigure(team, previousEnd)?.movedQuarter ||
    (!!deal && deal.closed > previousEnd);
  if (figure) return { ...figure, skipsQuarter };
  if (deal) {
    return { kind: "deal", leftOut: deal.name, growth: null, basis: "", source: deal.source, skipsQuarter };
  }
  return {
    kind: "investment",
    leftOut: "Investment gains and losses",
    growth: null,
    basis: "",
    source: investmentSource,
    skipsQuarter,
  };
};

// ---- One season ----

const seasonLine = (team, season) => {
  const index =
    season === currentSeason
      ? team.quarters.length - 1
      : team.quarters.findIndex((quarter) => formatQuarter(quarter.end) === season);
  if (index < 4) return null;
  const isLatest = index === team.quarters.length - 1;
  const revenueAt = (position) => team.quarters[position].revenue;
  const growthSince = (position) => (100 * (revenueAt(index) - revenueAt(position))) / revenueAt(position);
  const yearGrowth = isLatest ? team.stats.yearGrowth : growthSince(index - 4);
  const quarterGrowth = isLatest ? team.stats.quarterGrowth : growthSince(index - 1);
  const adjustment = adjustmentFor(team, team.quarters[index].end);
  const wins = team.results.slice(1, index + 1).filter((result) => result === "W").length;
  return {
    team,
    adjustment: adjustment?.kind ? adjustment : null,
    countedGrowth: adjustment?.kind ? adjustment.growth : yearGrowth,
    countedQuarter: adjustment?.skipsQuarter ? null : quarterGrowth,
    winRate: (100 * wins) / index,
  };
};

const round = (value) => Math.round(value * 1e6) / 1e6; // the same places as SQL
const limit = (value) => Math.max(-MARGIN_LIMIT, Math.min(MARGIN_LIMIT, value));

/** The middle figure of a conference, or of the league when the conference has too few. */
const typicalOf = (lines, measure, conference) => {
  const known = lines.filter((line) => line[measure] !== null);
  const own = known.filter((line) => line.team.conference === conference);
  const values = (own.length >= FEWEST_TEAMS ? own : known).map((line) => line[measure]);
  return { value: medianOf(values), isOwn: own.length >= FEWEST_TEAMS };
};

const byStanding = (a, b) =>
  b.margin - a.margin ||
  b.winRate - a.winRate ||
  (b.countedGrowth ?? -Infinity) - (a.countedGrowth ?? -Infinity) ||
  (a.team.slug < b.team.slug ? -1 : 1);

let seasons = {};

/** Every team's line for a season, best first, and what was typical in each conference. */
export const seasonTable = (season) => {
  if (seasons[season]) return seasons[season];
  const lines = teams
    .filter((team) => team.stats)
    .map((team) => seasonLine(team, season))
    .filter(Boolean);
  const typical = Object.fromEntries(
    conferences.map(({ slug }) => [
      slug,
      {
        growth: typicalOf(lines, "countedGrowth", slug),
        quarter: typicalOf(lines, "countedQuarter", slug),
        winRate: typicalOf(lines, "winRate", slug),
      },
    ]),
  );
  const marginOver = (value, baseline) => (value === null ? 0 : round(limit(value - baseline.value)));
  for (const line of lines) {
    const own = typical[line.team.conference];
    line.margin = marginOver(line.countedGrowth, own.growth);
    line.quarterMargin = marginOver(line.countedQuarter, own.quarter);
    line.winMargin = round(line.winRate - own.winRate.value);
  }
  lines.sort(byStanding);
  seasons[season] = { lines, typical, leagueTypical: typicalOf(lines, "countedGrowth").value };
  return seasons[season];
};

const mostReportedSeason = () => {
  const reported = teams.filter((team) => team.stats).map((team) => formatQuarter(team.stats.quarterEnd));
  const groups = [...Map.groupBy(reported, (season) => season)];
  return groups.reduce((most, group) => (group[1].length > most[1].length ? group : most), ["", []])[0];
};

/** Puts every team in order. Run again whenever a result or a figure changes. */
export const rankTeams = () => {
  seasons = {};
  currentSeason = mostReportedSeason();
  const { lines, typical, leagueTypical } = seasonTable(currentSeason);
  for (const { team, margin, countedGrowth, adjustment } of lines) {
    Object.assign(team.stats, { margin, countedGrowth, adjustment });
  }
  rankedTeams = lines.map(({ team }) => team);
  rankedTeams.forEach((team, index) => (team.rank = index + 1));
  leagueTypicalGrowth = leagueTypical;
  for (const conference of conferences) {
    conference.teams = teams.filter((team) => team.conference === conference.slug);
    conference.ranked = rankedTeams.filter((team) => team.conference === conference.slug);
    conference.ranked.forEach((team, index) => (team.conferenceRank = index + 1));
    const { value, isOwn } = typical[conference.slug].growth;
    conference.typicalGrowth = isOwn ? value : null;
  }
};

// ---- Figures that arrive later ----

const isUsableFigure = (row, team) =>
  team?.quarters.some((quarter) => quarter.end === row.end) &&
  typeof row.growth === "number" &&
  Math.abs(row.growth) <= 200 &&
  ["deal", "one-time", "investment"].includes(row.kind) &&
  /^https:\/\//.test(row.url || "");

/** Growth without a deal, one-time item or investment swing, found since the last SQL run. */
export const applyLiveGrowth = (rows) => {
  let isChanged = false;
  for (const row of rows) {
    const team = teamBySlug(row?.slug);
    if (!isUsableFigure(row, team)) continue;
    const figure = {
      growth: row.growth,
      kind: row.kind,
      leftOut: String(row.left_out || "").slice(0, 60),
      basis: row.basis === "company" ? "company" : "calculated",
      movedQuarter: !!row.moved,
      source: row.url,
    };
    if (JSON.stringify(counted[row.slug]?.[row.end]) === JSON.stringify(figure)) continue;
    liveCounted[row.slug] = { ...liveCounted[row.slug], [row.end]: figure };
    isChanged = true;
  }
  if (!isChanged) return;
  hasLiveGrowth = true;
  rankTeams();
};

// ---- Any quarter ----

/** Reported growth in one quarter, or null when there's no year earlier to compare with. */
export const growthInQuarter = (team, season) => {
  const index = team.quarters.findIndex((quarter) => formatQuarter(quarter.end) === season);
  if (index < 4) return null;
  const { revenue } = team.quarters[index];
  const before = team.quarters[index - 4].revenue;
  return { growth: (100 * (revenue - before)) / before, revenue };
};

/** The first quarter two teams share. */
export const firstSharedQuarter = (a, b) => [a, b].map((team) => team.quarters[0].end).sort()[1];
