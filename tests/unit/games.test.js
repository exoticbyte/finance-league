import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import {
  callFor,
  callProfit,
  cancelCall,
  earningsOdds,
  nextCloseDay,
  openCalls,
  placeCall,
} from "../../site/src/games/calls.js";
import { repairProfile, stakeSizes } from "../../site/src/games/profile.js";
import { settleEarnings } from "../../site/src/games/settlement.js";
import { emptyProfile, session } from "../../site/src/games/state.js";
import { calculateStats, teamBySlug } from "../../site/src/data/league.js";
import { rankTeams } from "../../site/src/data/ranking.js";
import { isTradingDay } from "../../site/src/market/hours.js";

rankTeams();

const NOW = new Date("2026-12-23T15:00:00Z").getTime(); // 10 AM in New York
const team = teamBySlug("visa");

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: NOW });
  session.profile = emptyProfile();
  session.stake = 50;
});

test("the exchange's holidays", () => {
  assert.ok(isTradingDay("2026-12-24"));
  assert.ok(!isTradingDay("2026-12-25"));
  assert.ok(!isTradingDay("2026-12-26")); // Saturday
});

test("a call after the cutoff settles on the next trading day", () => {
  assert.equal(nextCloseDay(), "2026-12-23");
  mock.timers.setTime(new Date("2026-12-24T17:45:00Z").getTime()); // half day, 15 minutes to go
  assert.equal(nextCloseDay(), "2026-12-28");
});

test("placing a call takes the stake once, and cancelling returns it", () => {
  const before = session.profile.coins;
  placeCall(team, "rev", "W");
  placeCall(team, "rev", "L"); // one open call per team
  assert.equal(session.profile.coins, before - 50);
  assert.equal(openCalls().length, 1);
  cancelCall(callFor(team, "rev").id);
  assert.equal(session.profile.coins, before);
});

test("nobody can stake coins they don't have", () => {
  session.profile.coins = 10;
  placeCall(team, "rev", "W");
  assert.equal(openCalls().length, 0);
  assert.equal(session.profile.coins, 10);
});

test("a new quarter settles the call and pays what the odds promised", () => {
  placeCall(team, "rev", "W");
  const { x: payout } = callFor(team, "rev");
  assert.equal(payout, earningsOdds(team).W);
  const { quarters } = team;
  const latest = quarters.at(-1);
  team.quarters = [...quarters, { end: "2026-12-31", revenue: latest.revenue * 1.05 }];
  calculateStats(team);
  const before = session.profile.coins;
  settleEarnings();
  assert.equal(openCalls().length, 0);
  assert.equal(session.profile.coins, before + Math.round(50 * payout));
  assert.equal(callProfit(session.profile.calls[0]), Math.round(50 * (payout - 1)));
  team.quarters = quarters;
  calculateStats(team);
});

test("a damaged saved club is repaired, not trusted", () => {
  const repaired = repairProfile({
    v: 1,
    name: "<img src=x>".repeat(10),
    c: "javascript:alert(1)",
    coins: "lots",
    calls: [null, { t: "nobody" }, { t: "visa", k: "px" }],
    fives: "no",
  });
  assert.ok(repaired.name.length <= 22);
  assert.match(repaired.c, /^#[0-9a-f]{6}$/i);
  assert.equal(repaired.coins, 0);
  assert.deepEqual(repaired.calls, []);
  assert.deepEqual(repaired.fives, []);
  assert.equal(repairProfile({ v: 99 }), null);
});

test("stake sizes only go up", () => {
  const sizes = stakeSizes();
  assert.deepEqual(
    sizes,
    [...sizes].sort((a, b) => a - b),
  );
});
