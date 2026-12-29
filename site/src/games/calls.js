import { teamBySlug } from "../data/league.js";
import { picksLocked } from "../data/schedule.js";
import { easternTime, shiftDay, todayEastern } from "../lib/dates.js";
import { formatMoney, formatPrice } from "../lib/format.js";
import { closingMinute, isTradingDay } from "../market/hours.js";
import { isQuoteFresh, quoteFor } from "../market/quotes.js";
import { addCoins } from "./profile.js";
import { session } from "./state.js";

// Calls: betting coins on a share price ("px") or on the next revenue report ("rev").
const MINUTE = 6e4;
const LAST_CALL = 30; // minutes before the close when price calls move to the next day
const UNDO_TIME = 2 * MINUTE;
const THESIS_TIME = 30 * MINUTE;

/** The close that a price call made now would settle on. */
export const nextCloseDay = () => {
  const now = easternTime();
  let day = now.day;
  if (isTradingDay(day) && now.minutes < closingMinute(day) - LAST_CALL) return day;
  do day = shiftDay(day, 1);
  while (!isTradingDay(day));
  return day;
};

/** What each side of an earnings call pays, from how often the team has beaten its last quarter. */
export const earningsOdds = (team) => {
  const quarters = team.quarters.length - 1;
  const chanceOfWin = (team.stats.wins + 1) / (quarters + 2);
  const payout = (chance) => Math.max(1.15, Math.min(8, Math.round(9.5 / chance) / 10));
  return { W: payout(chanceOfWin), L: payout(1 - chanceOfWin) };
};

export const openCalls = () => session.profile.calls.filter((call) => !call.done);

export const settledCalls = () => session.profile.calls.filter((call) => call.done);

/** The open call on this team, if there is one. */
export const callFor = (team, kind) =>
  openCalls().find(
    (call) =>
      call.t === team.slug &&
      call.k === kind &&
      (kind === "px" ? call.due === nextCloseDay() : call.after === team.stats.quarterEnd),
  );

const canPlace = (team, kind) => {
  if (session.profile.coins < session.stake || team.soldTo || callFor(team, kind)) return false;
  return kind === "px" ? isQuoteFresh(team) : !picksLocked(team);
};

export const placeCall = (team, kind, direction) => {
  if (!canPlace(team, kind)) return;
  const terms =
    kind === "px"
      ? { line: quoteFor(team).price, due: nextCloseDay(), x: 2 }
      : { after: team.stats.quarterEnd, x: earningsOdds(team)[direction] };
  const call = {
    id: Date.now().toString(36),
    t: team.slug,
    k: kind,
    dir: direction,
    stake: session.stake,
    at: Date.now(),
    ...terms,
  };
  session.profile.calls.unshift(call);
  addCoins(-call.stake, `${callSide(call)} ${team.name}`);
};

export const canCancel = (call) =>
  !call.done && (call.k === "px" ? Date.now() - call.at <= UNDO_TIME : !picksLocked(teamBySlug(call.t)));

export const cancelCall = (id) => {
  const call = session.profile.calls.find((other) => other.id === id);
  if (!call || !canCancel(call)) return;
  session.profile.calls = session.profile.calls.filter((other) => other !== call);
  addCoins(call.stake, `${callSide(call)} ${teamBySlug(call.t).name}, cancelled`);
};

/** The reason for a call locks after half an hour, so nobody can write it with hindsight. */
export const thesisOpen = (call) => !call.done && Date.now() - call.at < THESIS_TIME;

export const saveThesis = (call, text, tag) => {
  if (!thesisOpen(call)) return;
  call.why = text.trim().slice(0, 280);
  call.tag = tag;
  call.wat = Date.now();
};

// ---- Wording ----

export const callSide = (call) => {
  const isUp = call.dir === "W";
  if (call.k === "px") return isUp ? "Long" : "Short";
  return isUp ? "Over on" : "Under on";
};

export const callProfit = (call) => {
  if (call.push) return 0;
  return Math.round(call.ok ? call.stake * (call.x - 1) : -call.stake);
};

export const callLine = (call) =>
  call.k === "px"
    ? `${callSide(call)} from ${formatPrice(call.line)}, closed ${formatPrice(call.end)}`
    : `${call.dir === "W" ? "Over" : "Under"} last quarter, reported ${formatMoney(call.end)}`;

export const shortDay = (day) => {
  if (day === todayEastern()) return "today";
  if (day === shiftDay(todayEastern(), 1)) return "tomorrow";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
};

/** The visitor's pick on a scheduled report. */
export const pickFor = (report) =>
  session.profile.calls.find(
    (call) => call.k === "rev" && call.t === report.team && call.after === report.after,
  );
