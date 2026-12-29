import { teamBySlug } from "../data/league.js";
import { shiftDay, todayEastern } from "../lib/dates.js";
import { signedCount } from "../lib/format.js";
import { page } from "../lib/page.js";
import { fetchClosingPrices } from "../market/closing-prices.js";
import { isDayClosed } from "../market/hours.js";
import { callProfit, callSide, openCalls } from "./calls.js";
import { refreshFive } from "./five.js";
import { addCoins, logCoins, saveProfile } from "./profile.js";

// Closing calls once the real result is in.
// A move this large overnight is a share split, not a result.
const SPLIT = 0.35;

const describe = (call) => `${callSide(call)} ${teamBySlug(call.t).name}`;

const settle = (call, isRight, result) => {
  Object.assign(call, { done: todayEastern(), ok: isRight, end: result });
  if (isRight) {
    addCoins(call.stake * call.x, `${describe(call)}, paid out`, call.stake * (call.x - 1));
    page.notify({ coins: signedCount(callProfit(call)), text: `${describe(call)} paid.` });
  } else {
    logCoins(`${describe(call)}, closed at a loss`, 0);
    saveProfile();
  }
};

const refund = (call, result, reason) => {
  Object.assign(call, { done: todayEastern(), push: 1, end: result });
  addCoins(call.stake, `${describe(call)}, ${reason}`);
};

export const settleEarnings = () => {
  for (const call of openCalls().filter(({ k }) => k === "rev")) {
    const team = teamBySlug(call.t);
    const next = team.quarters.findIndex(({ end }) => end > call.after);
    if (next > 0) settle(call, team.results[next] === call.dir, team.quarters[next].revenue);
  }
};

/** Shares that stopped trading in a sale can't be settled, so the coins come back. */
const refundDelisted = () => {
  for (const call of openCalls().filter(({ t }) => teamBySlug(t).soldTo)) {
    refund(call, call.line, "voided by the sale");
  }
};

export const settlePrices = async () => {
  const due = openCalls().filter((call) => call.k === "px" && isDayClosed(call.due));
  if (!due.length) return;
  const firstDay = due.map((call) => call.due).sort()[0];
  const closes = await fetchClosingPrices(
    due.map((call) => teamBySlug(call.t).ticker),
    shiftDay(firstDay, -1),
  );
  if (!closes) return;
  let settled = 0;
  for (const call of due) {
    const close = closes[teamBySlug(call.t).ticker]?.find(([day]) => day >= call.due && isDayClosed(day));
    if (!close || call.done) continue;
    const [, price] = close;
    if (Math.abs(price / call.line - 1) > SPLIT) refund(call, price, "voided by a share split");
    else if (price.toFixed(2) === call.line.toFixed(2)) refund(call, price, "flat");
    else settle(call, price > call.line === (call.dir === "W"), price);
    settled++;
  }
  if (settled) page.redrawPlay();
};

/** Everything that may have come due since the last visit. */
export const settleEverything = () => {
  refundDelisted();
  settleEarnings();
  settlePrices();
  refreshFive();
};
