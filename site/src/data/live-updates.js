import { daysBetween, isDay, todayEastern, todayLocal } from "../lib/dates.js";
import { calculateStats, league, teamBySlug } from "./league.js";
import { outletName } from "./news.js";
import { applyLiveGrowth, rankTeams } from "./ranking.js";
import { roleCode, titleCaseRole } from "./roles.js";
import { nextReport, setReport } from "./schedule.js";

// Data that arrives after the page is built. Everything here comes from outside, so
// each field is checked and cut to length, and a row that doesn't fit is skipped.
const listOf = (value) => (Array.isArray(value) ? value : []);
const textOf = (value, length) => (typeof value === "string" ? value.trim().slice(0, length) : "");
const linkOf = (value) => (/^https:\/\//.test(value || "") ? value : "");

// ---- Results ----

// A result only counts when it's the very next quarter and the size makes sense.
const isNextQuarter = (team, row) => {
  const latest = team?.quarters.at(-1);
  if (!latest || !isDay(row.end) || !linkOf(row.url) || row.end > todayLocal()) return false;
  const gap = daysBetween(latest.end, row.end);
  const revenue = Number(row.rev);
  return gap > 75 && gap < 105 && revenue > latest.revenue * 0.3 && revenue < latest.revenue * 3;
};

const applyResults = (rows) => {
  const oldestFirst = [...rows].sort((a, b) => String(a.end).localeCompare(String(b.end)));
  let isChanged = false;
  for (const row of oldestFirst) {
    const team = teamBySlug(row?.slug);
    if (!isNextQuarter(team, row)) continue;
    team.quarters.push({ end: row.end, revenue: Number(row.rev) });
    team.isFresh = true;
    calculateStats(team);
    isChanged = true;
  }
  if (isChanged) rankTeams();
};

// ---- Lineups ----

const applyLeaders = (rows) => {
  for (const row of rows) {
    const team = teamBySlug(row?.slug);
    if (!team || !isDay(row.checked)) continue;
    const people = listOf(row.people)
      .filter((person) => textOf(person?.name, 60) && textOf(person.role, 90) && linkOf(person.url))
      .slice(0, 8)
      .map((person) => ({
        name: textOf(person.name, 60),
        role: titleCaseRole(textOf(person.role, 90)),
        code: roleCode(person.role),
        since: /^\d{4}$/.test(person.since || "") ? String(person.since) : "",
        checked: row.checked,
        source: person.url,
      }));
    if (people.length) team.people = people;
  }
};

// ---- Histories ----

const namedLinks = (value) =>
  listOf(value)
    .map((source) => ({ name: textOf(source?.n, 60), url: linkOf(source?.u) }))
    .filter((source) => source.name && source.url)
    .slice(0, 8);

/**
 * Sources found for single chapters, and corrections to their wording. A chapter that already has a
 * link only changes when it was checked after the page was built, so an old check can't undo an edit.
 */
const applyChapters = (team, { ch: chapters, chchecked: checked }) => {
  const isNewer = isDay(checked) && checked >= league.builtOn;
  for (const row of listOf(chapters)) {
    const sameYear = team.story.filter(({ year }) => year === String(row?.y));
    const chapter =
      sameYear.find(({ source }) => !source?.url) || (sameYear.length === 1 ? sameYear[0] : null);
    if (!chapter || !linkOf(row.u) || (chapter.source?.url && !isNewer)) continue;
    chapter.source = { name: outletName(textOf(row.n, 80)), url: row.u };
    const text = textOf(row.text, 260);
    if (text.length > 20) chapter.text = text;
  }
};

/** Links that confirm what is said about a key figure. */
const applyFigures = (team, figures) => {
  for (const row of listOf(figures)) {
    const figure = team.figures.find(({ name }) => name === row?.n);
    if (!figure || !linkOf(row.u)) continue;
    figure.source = { name: outletName(textOf(row.s, 80)), url: row.u };
    const text = textOf(row.text, 260);
    if (text.length > 20) figure.text = text;
  }
};

const applyHistory = (rows) => {
  for (const row of rows) {
    const team = teamBySlug(row?.slug);
    if (!team) continue;
    applyChapters(team, row);
    applyFigures(team, row.fig);
    const sources = namedLinks(row.src);
    if (!isDay(row.checked) || !sources.length) continue;
    const income = listOf(row.m)
      .map((stream) => ({ name: textOf(stream?.k, 60), text: textOf(stream?.t, 160).replace(/\.$/, "") }))
      .filter((stream) => stream.name && stream.text);
    Object.assign(team, {
      sources,
      founded: Number(row.y) > 1600 ? Number(row.y) : team.founded,
      origin: textOf(row.by, 120) || team.origin,
      // Each stream is explained by its kind, so a new list only fits when the count is the same.
      income:
        income.length === team.income.length
          ? team.income.map((stream, index) => ({ ...stream, ...income[index] }))
          : team.income,
    });
  }
};

// ---- What's next ----

/** Plans that haven't passed yet. */
export const currentPlans = (team) => team.plans.filter(({ until }) => !until || until >= todayEastern());

const applySale = (team, sale) => {
  const name = textOf(sale?.name, 60);
  if (name && isDay(sale.last)) team.soldTo = { name, lastTraded: sale.last, isDone: true };
};

const applyReportDate = (team, { date: day, time, url }) => {
  const daysAway = isDay(day) ? daysBetween(todayEastern(), day) : NaN;
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  const isPlausible = daysAway >= -10 && daysAway <= 130 && weekday > 0 && weekday < 6;
  if (!team.stats || team.soldTo || !isPlausible || !linkOf(url)) return;
  const known = { day, time: /^\d\d:\d\d$/.test(time || "") ? time : undefined, source: url };
  const current = nextReport(team);
  if (current) {
    setReport({ ...current, ...known });
    return;
  }
  const yearAgo = team.quarters.at(-4);
  setReport({
    team: team.slug,
    ...known,
    after: team.stats.quarterEnd,
    line: team.stats.revenue,
    yearAgo: yearAgo.revenue,
    yearAgoResult: team.results.at(-4),
    yearAgoQuarter: yearAgo.end,
  });
};

const applyPlans = (rows) => {
  for (const row of rows) {
    const team = teamBySlug(row?.slug);
    if (!team || !isDay(row.checked)) continue;
    applySale(team, row.out);
    const plans = listOf(row.items)
      .map((item) => ({
        when: textOf(item?.when, 36),
        text: textOf(item?.text, 110),
        outlet: textOf(item?.source, 50),
        url: linkOf(item?.url),
        until: isDay(item?.until) ? item.until : "",
      }))
      .filter((plan) => plan.when && plan.text && plan.url && plan.until)
      .slice(0, 4);
    if (plans.length) team.plans = plans;
    if (row.report) applyReportDate(team, row.report);
  }
};

// ---- Status ----

/** When each kind of data was last checked: { news: { at, teams }, ... } */
export const pulse = {};

const applyPulse = (rows) => {
  for (const row of rows) {
    const at = Date.parse(row?.at);
    if (typeof row?.id === "string" && !Number.isNaN(at)) {
      pulse[row.id] = { at, teams: Number(row.teams) || 0 };
    }
  }
};

/** Skips anything in the list that isn't a record at all. */
const onRecords = (apply) => (rows) => apply(rows.filter((row) => row !== null && typeof row === "object"));

/** Every kind of data that keeps arriving, by its name in the database. */
export const UPDATES = {
  results: onRecords(applyResults),
  counted: onRecords(applyLiveGrowth),
  leaders: onRecords(applyLeaders),
  history: onRecords(applyHistory),
  next: onRecords(applyPlans),
  pulse: onRecords(applyPulse),
};
