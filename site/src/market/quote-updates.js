import { ui } from "../app/state.js";
import { conferenceBySlug, teamBySlug } from "../data/league.js";
import { session } from "../games/state.js";
import { easternTime } from "../lib/dates.js";
import { page } from "../lib/page.js";
import { reportProblem } from "../lib/report.js";
import { closingMinute, isMarketHours, lastCloseTime } from "./hours.js";
import {
  listedTeams,
  parseQuotes,
  quotedTeams,
  quoteFor,
  saveQuotes,
  showsPrices,
  storeQuotes,
} from "./quotes.js";
import { market } from "./state.js";
import { askTwelveData, checkPlan, countLookups, lookupsThisMinute } from "./twelve-data.js";

// Keeps prices current without going over the plan's lookups per minute and per day.
// The team on screen goes first, then followed teams, then whoever has waited longest.
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAILY_RESERVE = 12; // kept back for closing prices
const MOST_PER_CALL = 40;

// The connection itself needs attention. Trying again won't help until the visitor acts.
const CONNECTION_PROBLEMS = [
  "needs_reauth",
  "server_not_connected",
  "server_not_found",
  "selection_required",
  "not_in_manifest",
  "blocked_by_policy",
  "approval_required",
];

const quoteAge = (team) => Date.now() - (quoteFor(team)?.receivedAt || 0);

const isSkipped = (team) => !!team.soldTo || market.skippedTickers[team.ticker] > 0;

const isStale = (team) =>
  isMarketHours() ? quoteAge(team) > 25 * SECOND : !((quoteFor(team)?.receivedAt || 0) > lastCloseTime());

const teamsOnScreen = () => {
  const route = location.hash.slice(1);
  if (route === "play-calls") {
    if (ui.callKind !== "px") return [];
    return conferenceBySlug(ui.deskConference).ranked.filter(
      (team) => team.ticker && !isSkipped(team) && quoteAge(team) > 5 * MINUTE,
    );
  }
  const shown = route.startsWith("compare") ? ui.matchup.map(teamBySlug) : [teamBySlug(route)];
  return shown.filter((team) => {
    if (!team?.ticker || team.soldTo) return false;
    const misses = market.skippedTickers[team.ticker] || 0;
    return misses === 0 || (misses === 1 && quoteFor(team));
  });
};

const startNewDay = () => {
  const today = new Date().toISOString().slice(0, 10);
  if (market.creditsUsed.d === today) return;
  market.creditsUsed = { d: today, n: 0 };
  if (market.status === "spent") market.status = "ok";
};

// How many teams to look up this minute, so the day's allowance lasts until the close.
const lookupsPerMinute = (leftToday, isFirstLoad) => {
  if (isFirstLoad || !isMarketHours()) return market.plan.min;
  const { day, minutes } = easternTime();
  const minutesLeft = Math.max(1, closingMinute(day) - minutes);
  return Math.max(2, Math.min(market.plan.min, Math.floor(leftToday / minutesLeft)));
};

const chooseTeams = (leftToday) => {
  const isFirstLoad = listedTeams.some((team) => !quoteFor(team) && !isSkipped(team));
  const used = lookupsThisMinute();
  const pace = lookupsPerMinute(leftToday, isFirstLoad);

  const onScreen = teamsOnScreen().filter((team) =>
    isMarketHours() ? quoteAge(team) > 50 * SECOND : isStale(team),
  );
  const isOverdue = (team) => session.followed.has(team.slug) && quoteAge(team) > 5 * MINUTE;
  const waiting = listedTeams
    .filter((team) => !isSkipped(team) && isStale(team) && !onScreen.includes(team))
    .sort((a, b) => isOverdue(b) - isOverdue(a) || quoteAge(b) - quoteAge(a));

  let room = Math.max(pace - used, 0);
  if (onScreen.length) room = Math.max(room, Math.min(onScreen.length, market.plan.min - used));
  const chosen = [...onScreen, ...waiting].slice(0, Math.min(room, leftToday, MOST_PER_CALL));

  // In the background it's better to wait and ask for a full batch at once.
  const fullBatch = Math.min(pace, MOST_PER_CALL, leftToday, waiting.length);
  const isWorthAsking = isFirstLoad || onScreen.length > 0 || chosen.length >= fullBatch;
  return isWorthAsking ? chosen : [];
};

const handleFailure = (error) => {
  const code = error?.code || "";
  const message = String(error?.message || "");
  if (/credit/i.test(message)) {
    market.retryAt = Date.now() + (/\bday\b|daily/i.test(message) ? 60 * MINUTE : 62 * SECOND);
    return;
  }
  if (CONNECTION_PROBLEMS.includes(code)) {
    market.status = code === "server_not_found" ? "server_not_connected" : code;
    if (code !== "approval_required") {
      market.quotes = {};
      saveQuotes();
      page.refresh();
    }
    page.quoteStatusChanged();
    return;
  }
  reportProblem("prices did not load", error);
  market.failures++;
  market.retryAt = Date.now() + Math.min(10 * MINUTE, 45 * SECOND * 2 ** market.failures);
  if (market.failures > 2 && !quotedTeams().length) {
    market.status = "error";
    page.quoteStatusChanged();
  }
};

const fetchQuotes = async (chosen) => {
  const hadPrices = showsPrices();
  const openTeam = teamBySlug(ui.openTeam);
  const openTeamHadQuote = !!(openTeam && quoteFor(openTeam));

  const reply = await askTwelveData("get_quote", {
    symbol: chosen.map((team) => team.ticker).join(","),
    country: "United States",
  });
  const stored = storeQuotes(parseQuotes(reply), chosen);
  market.failures = stored.length ? 0 : market.failures + 1;
  if (market.failures > 3) market.retryAt = Date.now() + 10 * MINUTE;
  market.status = "ok";
  saveQuotes();
  page.quotesArrived(stored);

  // Most updates only change numbers in place. These ones change what the page shows.
  const isOnGame = /^#play-(calls|five)/.test(location.hash);
  const changesPage =
    showsPrices() !== hadPrices ||
    (openTeam && !openTeamHadQuote && quoteFor(openTeam)) ||
    (isOnGame && stored.some(([, previous]) => !previous || Date.now() - previous.receivedAt > 10 * MINUTE));
  if (changesPage) page.refresh();
  else page.quoteStatusChanged();
};

export const refreshQuotes = async () => {
  const canAsk =
    market.connector &&
    !market.isFetching &&
    !market.closingPricesQueued &&
    !document.hidden &&
    Date.now() >= market.retryAt &&
    ["ok", "wait", "spent"].includes(market.status);
  if (!canAsk) return;

  startNewDay();
  const leftToday = market.plan.day - DAILY_RESERVE - market.creditsUsed.n;
  if (leftToday < 1) {
    if (market.status !== "spent") {
      market.status = "spent";
      page.quoteStatusChanged();
    }
    return;
  }

  const chosen = chooseTeams(leftToday);
  if (!chosen.length) return;
  market.isFetching = true;
  countLookups(chosen.length);
  try {
    await fetchQuotes(chosen);
  } catch (error) {
    handleFailure(error);
  } finally {
    market.isFetching = false;
  }
};

export const startQuotes = async () => {
  try {
    await checkPlan();
  } catch (error) {
    reportProblem("could not read the price plan, using the free one's limits", error);
  }
  refreshQuotes();
};

/** The visitor pressed "Turn on Share Prices" after a problem. */
export const retryQuotes = () => {
  market.status = "wait";
  market.retryAt = 0;
  market.failures = 0;
  startQuotes();
};
