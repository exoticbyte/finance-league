import { teamBySlug, teams } from "../data/league.js";
import { easternTime, shiftDay, todayEastern } from "../lib/dates.js";
import { ordinal, signedCount } from "../lib/format.js";
import { page } from "../lib/page.js";
import { load, save } from "../lib/storage.js";
import {
  BENCHMARK,
  fetchClosingPrices,
  isLoadingClosingPrices,
  livePriceToday,
  refreshBenchmark,
} from "../market/closing-prices.js";
import { closingMinute, isDayClosed, isTradingDay, lastCloseTime } from "../market/hours.js";
import { market } from "../market/state.js";
import { addCoins, logCoins, saveProfile } from "./profile.js";
import { FIVE_SPOTS, PLACE_PAYOUTS, PLACE_POINTS } from "./rules.js";
import { session } from "./state.js";

// Fantasy Five: draft one team per spot, hold them for five trading days, and
// finish ahead of the S&P 500 and six house clubs.
const DAYS = 5;

// ---- House clubs ----

const growthSwing = (team) => {
  const revenues = team.quarters.map((quarter) => quarter.revenue);
  const changes = revenues.slice(1).map((revenue, index) => revenue / revenues[index] - 1);
  const mean = changes.reduce((sum, change) => sum + change, 0) / changes.length;
  return Math.sqrt(changes.reduce((sum, change) => sum + (change - mean) ** 2, 0) / changes.length);
};

/**
 * House clubs are not people. Each follows one rule, uses the same real prices,
 * and can't change its picks once the week starts.
 */
export const HOUSE_CLUBS = [
  {
    id: "big",
    name: "Large Cap",
    color: "#3b82f6",
    pattern: 0,
    note: "House, largest by revenue",
    score: (team) => team.stats.revenue,
  },
  {
    id: "hot",
    name: "Momentum",
    color: "#e5484d",
    pattern: 2,
    note: "House, fastest growing",
    score: (team) => team.stats.yearGrowth,
  },
  {
    id: "deep",
    name: "Contrarian",
    color: "#0fa3a3",
    pattern: 1,
    note: "House, slowest growing",
    score: (team) => -team.stats.yearGrowth,
  },
  {
    id: "strk",
    name: "Consistency",
    color: "#f59f0a",
    pattern: 3,
    note: "House, most quarters won",
    score: (team) => team.stats.wins + team.stats.yearGrowth / 1e4,
  },
  {
    id: "small",
    name: "Small Cap",
    color: "#8b5cf6",
    pattern: 2,
    note: "House, smallest by revenue",
    score: (team) => -team.stats.revenue,
  },
  {
    id: "calm",
    name: "Stability",
    color: "#e6e8ec",
    pattern: 1,
    note: "House, steadiest revenue",
    score: (team) => -growthSwing(team),
  },
];

export const spotPool = (spot) => {
  const [, , conferences] = FIVE_SPOTS.find(([key]) => key === spot);
  return teams.filter(
    (team) => team.ticker && team.stats && !team.soldTo && conferences.includes(team.conference),
  );
};

const housePick = ({ score }) => {
  const picks = {};
  for (const [spot] of FIVE_SPOTS) {
    const [best] = spotPool(spot).sort((a, b) => score(b) - score(a) || a.slug.localeCompare(b.slug));
    picks[spot] = best.slug;
  }
  const strength = (spot) => score(teamBySlug(picks[spot]));
  const captain = Object.keys(picks).reduce((top, spot) => (strength(spot) > strength(top) ? spot : top));
  return { p: picks, cap: captain };
};

const housePicks = () => Object.fromEntries(HOUSE_CLUBS.map((club) => [club.id, housePick(club)]));

// ---- Scoring ----

/** How far a share has moved since the starting close, over at most five trading days. */
const moveSince = (ticker, startDay) => {
  const closes = market.closingPrices[ticker];
  const start = closes?.findLast(([day]) => day <= startDay);
  if (!start) return null;
  const since = closes.filter(([day]) => day > startDay && isDayClosed(day)).slice(0, DAYS);
  const [lastDay = "", lastClose = start[1]] = since.at(-1) || [];
  const change = (price) => 100 * (price / start[1] - 1);

  // Closing prices come once a day. While the market is open, the live price stands in for today's.
  const today = todayEastern();
  const isTodayOpen = since.length < DAYS && startDay < today && isTradingDay(today) && !isDayClosed(today);
  const livePrice = isTodayOpen ? livePriceToday(ticker) : 0;
  return {
    days: since.length,
    live: livePrice > 0,
    v: change(livePrice || lastClose),
    day: lastDay,
  };
};

/** A side's average move, with the captain counted twice. Null until every price is in. */
const scoreSide = (side, startDay) => {
  const moves = FIVE_SPOTS.map(([spot]) => [spot, moveSince(teamBySlug(side.p[spot]).ticker, startDay)]);
  if (moves.some(([, move]) => !move)) return null;
  const weight = (spot) => (spot === side.cap ? 2 : 1);
  const total = moves.reduce((sum, [spot, move]) => sum + move.v * weight(spot), 0);
  const weights = moves.reduce((sum, [spot]) => sum + weight(spot), 0);
  return {
    v: total / weights,
    each: Object.fromEntries(moves.map(([spot, move]) => [spot, move.v])),
  };
};

export const scoreFive = (week) => {
  const benchmark = moveSince(BENCHMARK, week.base);
  const mine = benchmark && scoreSide(week, week.base);
  if (!mine) return null;
  const house = HOUSE_CLUBS.map(({ id }) => ({
    id,
    v: week.riv?.[id] ? scoreSide(week.riv[id], week.base)?.v : undefined,
  }));
  const table = [{ id: "me", v: mine.v }, { id: "spy", v: benchmark.v }, ...house]
    .filter(({ v }) => v !== undefined)
    .sort((a, b) => b.v - a.v);
  return {
    you: mine.v,
    spy: benchmark.v,
    each: mine.each,
    days: benchmark.days,
    live: benchmark.live,
    lastDay: benchmark.day,
    table,
    full: table.length === HOUSE_CLUBS.length + 2,
    place: table.findIndex(({ id }) => id === "me") + 1,
    over: benchmark.days >= DAYS,
  };
};

export const seasonPoints = () => {
  const ids = ["me", "spy", ...HOUSE_CLUBS.map(({ id }) => id)];
  const rows = Object.fromEntries(ids.map((id) => [id, { id, p: 0, w: 0, v: 0, n: 0 }]));
  for (const week of session.profile.fives) {
    (week.tb || []).forEach(([id, move], index) => {
      const row = rows[id];
      if (!row) return;
      row.p += PLACE_POINTS[index] || 0;
      row.w += index === 0 ? 1 : 0;
      row.v += move;
      row.n++;
    });
  }
  return Object.values(rows).sort((a, b) => b.p - a.p || b.v - a.v);
};

// ---- Playing a week ----

/** Today when the market hasn't closed yet, otherwise the last trading day. */
const startDay = () => {
  const now = easternTime();
  const isBeforeClose = isTradingDay(now.day) && now.minutes < closingMinute(now.day);
  return isBeforeClose ? now.day : easternTime(new Date(lastCloseTime())).day;
};

export const isDraftFull = () => FIVE_SPOTS.every(([spot]) => teamBySlug(session.profile.draft[spot]));

export const canLockIn = () =>
  session.profile.coins >= session.stake && !!session.profile.cap && isDraftFull();

export const lockIn = () => {
  if (!canLockIn()) return false;
  session.profile.five = {
    p: { ...session.profile.draft },
    cap: session.profile.cap,
    stake: session.stake,
    base: startDay(),
    at: Date.now(),
    v2: 1,
    riv: housePicks(),
  };
  addCoins(-session.stake, "Fantasy Five");
  session.fiveCheckedAt = 0;
  return true;
};

const trackedTickers = (week) =>
  [week, ...Object.values(week.riv || {})]
    .flatMap((side) => FIVE_SPOTS.map(([spot]) => teamBySlug(side.p[spot])?.ticker))
    .filter(Boolean);

const loadClosingPrices = async (week) => {
  const found = await fetchClosingPrices(trackedTickers(week), shiftDay(week.base, -6));
  session.fiveCheckedAt = Date.now();
  if (!found) return;
  const recent = Object.entries(market.closingPrices).map(([ticker, closes]) => [ticker, closes.slice(-12)]);
  save("closingPrices", { at: session.fiveCheckedAt, b: Object.fromEntries(recent) });
};

export const restoreClosingPrices = () => {
  const saved = load("closingPrices");
  if (!saved?.b) return;
  market.closingPrices = saved.b;
  session.fiveCheckedAt = saved.at;
};

const needsClosingPrices = (week) => {
  const today = todayEastern();
  const missesToday =
    isTradingDay(today) &&
    isDayClosed(today) &&
    !market.closingPrices[BENCHMARK]?.some(([day]) => day === today);
  const isOld = Date.now() - session.fiveCheckedAt > 20 * 36e5;
  return !scoreFive(week)?.full || missesToday || isOld;
};

// Weeks from before the house clubs paid out against the S&P 500 alone.
const payoutFor = (week, score) => {
  const lead = score.you - score.spy;
  const oldRules = lead >= 3 ? 3 : lead > 0 ? 2 : 0;
  return Math.max(PLACE_PAYOUTS[score.place - 1] || 0, week.v2 ? 0 : oldRules);
};

const finishWeek = (week, score) => {
  const { profile } = session;
  const payout = payoutFor(week, score);
  const place = ordinal(score.place);
  profile.fives = [
    {
      d: score.lastDay,
      you: Number(score.you.toFixed(2)),
      spy: Number(score.spy.toFixed(2)),
      x: payout,
      stake: week.stake,
      n: score.place,
      tb: score.table.map(({ id, v }) => [id, Number(v.toFixed(2))]),
    },
    ...profile.fives,
  ].slice(0, 60);
  profile.five = null;
  const winnings = Math.round(week.stake * payout);
  if (payout) {
    addCoins(winnings, `Fantasy Five, finished ${place}`, winnings - week.stake);
    page.notify({ coins: signedCount(winnings - week.stake), text: `Your five finished ${place} of 8.` });
  } else {
    logCoins(`Fantasy Five, finished ${place}`, 0);
    saveProfile();
  }
};

/** Brings the running week up to date, and closes it once five days are in. */
export const refreshFive = async (isForced = false) => {
  const week = session.profile.five;
  if (!week || !market.connector || isLoadingClosingPrices()) return;
  let changed = isForced;
  if (!week.riv) {
    week.riv = housePicks();
    saveProfile();
    changed = true;
  }
  if (await refreshBenchmark()) changed = true;
  const checkedRecently = Date.now() - session.fiveCheckedAt <= 6e5;
  if (isForced || (!checkedRecently && needsClosingPrices(week))) {
    await loadClosingPrices(week);
    changed = true;
  }
  const score = scoreFive(week);
  if (score?.over && score.full && session.profile.five === week) {
    finishWeek(week, score);
    changed = true;
  }
  if (changed) page.redrawPlay();
};
