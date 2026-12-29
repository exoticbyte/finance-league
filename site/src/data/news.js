import { live } from "../app/state.js";
import { daysBetween, isDay, shiftDay, todayLocal } from "../lib/dates.js";
import { formatDate, formatMoney, formatPercent, monthName } from "../lib/format.js";
import { teamBySlug, teams } from "./league.js";
import { isWeakOutlet } from "./links.js";

// The Wire: headlines, leadership moves, setbacks and results in one feed.
// Every item: { team, date, kind, title, text, url } and, for some, role, source, from, to.
export const KIND_LABELS = {
  in: "Appointed",
  out: "Departed",
  up: "Promoted",
  setback: "Company Event",
  result: "Earnings",
  news: "Headline",
};

const KEEP_DAYS = 60;

const newestFirst = (a, b) => b.date.localeCompare(a.date);

// ---- Headlines ----

const MOVE_WORDS =
  /\b(names|hires|appoints|poaches|promotes|retiring|retires|steps down|stepping down|steps aside|succeeds?|resigns|moves .* chief)\b/i;
const NOT_A_MOVE = /\b(sued|lawsuit|shares|index|analyst says)\b/i;

const isAboutMove = ({ kind, title }) =>
  kind === "move" || (!kind && MOVE_WORDS.test(title) && !NOT_A_MOVE.test(title));

/** Turns saved or found headlines into feed items. Rows that don't fit are dropped. */
export const cleanNews = (rows) => {
  const oldest = shiftDay(todayLocal(), -KEEP_DAYS);
  return rows
    .filter((row) => teamBySlug(row?.slug) && typeof row.title === "string" && isDay(row.date))
    .filter((row) => row.date >= oldest && !isWeakOutlet(row.url))
    .map((row) => ({
      id: String(row.id || ""),
      team: teamBySlug(row.slug),
      date: row.date,
      kind: "news",
      title: row.title.slice(0, 300),
      text: String(row.summary || "").slice(0, 400),
      source: String(row.source || "").slice(0, 80),
      url: /^https:\/\//.test(row.url || "") ? row.url : "",
      isMove: isAboutMove(row),
    }))
    .sort((a, b) => newestFirst(a, b) || a.team.name.localeCompare(b.team.name));
};

export const newsFor = (team) => live.headlines.filter((item) => item.team === team);

/** "Reuters (via Yahoo Finance)" is Reuters. */
export const outletName = (source) => String(source || "").replace(/\s*(\(via .*\)|via .*)$/i, "");

export const outlets = () => new Set(live.headlines.map((item) => outletName(item.source)).filter(Boolean));

/** The teams with the most headlines: [[team, count], ...] */
export const mostNews = () =>
  [...Map.groupBy(live.headlines, (item) => item.team)]
    .map(([team, items]) => [team, items.length])
    .sort(([teamA, countA], [teamB, countB]) => countB - countA || teamA.name.localeCompare(teamB.name))
    .slice(0, 6);

// ---- The league's own items ----

const moveItem = (team, move) => ({
  team,
  date: move.date,
  isMonthOnly: move.isMonthOnly,
  kind: move.kind,
  title: move.name,
  role: move.role,
  text: move.detail,
  url: move.source,
  from: move.from || "",
  to: move.to || "",
});

const setbackItem = (team, setback) => ({
  team,
  date: setback.date,
  kind: "setback",
  title: setback.title,
  text: setback.detail,
  url: setback.source,
});

const resultItem = (team) => {
  const { quarterEnd, revenue, yearGrowth, streak } = team.stats;
  return {
    team,
    date: quarterEnd,
    kind: "result",
    title: `Quarterly revenue of ${formatMoney(revenue)}`,
    text: `${formatPercent(yearGrowth)} year over year, ${streak[0] === "W" ? "up" : "down"} from the prior quarter`,
    url: "",
  };
};

const resultsLast = (a, b) => (a.kind === "result") - (b.kind === "result");

/** Moves, setbacks and results, newest first. */
export let leagueItems = [];

export const buildWire = () => {
  leagueItems = teams
    .flatMap((team) => [
      ...team.moves.map((move) => moveItem(team, move)),
      ...team.setbacks.map((setback) => setbackItem(team, setback)),
      ...(team.stats ? [resultItem(team)] : []),
    ])
    .sort((a, b) => newestFirst(a, b) || resultsLast(a, b) || (a.team.rank ?? 99) - (b.team.rank ?? 99));
};

// ---- Feeds ----

// A move already in the league's own list doesn't need its headline too.
const isRepeat = (headline) =>
  headline.isMove &&
  leagueItems.some(
    (item) =>
      item.role && item.team === headline.team && headline.title.includes(item.title.split(" ").at(-1)),
  );

export const allFeed = () =>
  [...live.headlines.filter((item) => !isRepeat(item)), ...leagueItems].sort(
    (a, b) => newestFirst(a, b) || resultsLast(a, b),
  );

/** The newest stories, at most one per team and one per link. */
export const topFeed = (count) => {
  const seen = new Set();
  const isNew = (key) => !key || (!seen.has(key) && !!seen.add(key));
  return allFeed()
    .filter((item) => item.kind !== "result" && isNew(item.url) && isNew(item.team))
    .slice(0, count);
};

/** Leadership moves. One between two teams appears once, under the team someone joins. */
export const moveFeed = () => {
  const moves = leagueItems.filter((item) => item.role);
  const covered = new Set(moves.map((item) => item.url));
  const headlines = live.headlines.filter((item) => item.isMove && !covered.has(item.url) && !isRepeat(item));
  return [...moves.filter((item) => !teamBySlug(item.to)), ...headlines].sort(newestFirst);
};

/** Hires announced but not yet in the job, soonest first. */
export const upcomingStarts = () =>
  teams
    .flatMap((team) => team.moves.map((move) => ({ team, move })))
    .filter(({ move }) => move.starts > todayLocal())
    .map((start) => ({ ...start, days: daysBetween(todayLocal(), start.move.starts) }))
    .sort((a, b) => a.days - b.days);

// ---- Wording ----

export const itemDate = (item, withYear = true) => {
  if (!item.isMonthOnly) return formatDate(item.date, withYear);
  return `${monthName(item.date).slice(0, 3)}${withYear ? ` ${item.date.slice(0, 4)}` : ""}`;
};

/** "Citi to Wells Fargo", "Joins Visa", "Promoted at KKR" */
export const moveRoute = ({ kind, team, from, to }) => {
  if (kind === "up") return `Promoted at ${team.name}`;
  if (kind === "out") {
    const next = teamBySlug(to)?.name;
    if (next) return `${team.name} to ${next}`;
    return to ? `${team.name}, ${to.toLowerCase()}` : team.name;
  }
  const previous = teamBySlug(from)?.name || from;
  return previous ? `${previous} to ${team.name}` : `Joins ${team.name}`;
};
