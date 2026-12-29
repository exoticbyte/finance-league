import { live } from "../app/state.js";
import { teamBySlug } from "../data/league.js";
import { isDay, shiftDay, todayEastern } from "../lib/dates.js";
import { page } from "../lib/page.js";
import { reportProblem } from "../lib/report.js";
import { forget, load, save } from "../lib/storage.js";
import { cleanViews, mergeViews } from "./coverage.js";
import {
  CREST_COLORS,
  DAILY_PAY,
  EMBLEMS,
  FIVE_SPOTS,
  LEVELS,
  SIGNING_BONUS,
  STAKE_SIZES,
  STREAK_BONUS,
} from "./rules.js";
import { emptyProfile, session } from "./state.js";

// The visitor's club: coins, level, daily pay, and keeping it saved.
const NAME_LENGTH = 22;
const SAVE_DELAY = 1200;

const list = (value) => (Array.isArray(value) ? value : []);
const count = (value) => Math.max(0, Number(value) || 0);

export const cleanName = (name) =>
  String(name || "")
    .trim()
    .slice(0, NAME_LENGTH);

// ---- Reading a saved club ----

const isCall = (call) =>
  !!teamBySlug(call?.t) &&
  ["px", "rev"].includes(call.k) &&
  ["W", "L"].includes(call.dir) &&
  [call.stake, call.at, call.x].every(Number.isFinite) &&
  (!call.done || isDay(call.done));

const isWeek = (week) => isDay(week?.d) && [week.stake, week.x].every(Number.isFinite);

/** Rebuilds a club from saved data, which may be old, damaged or edited by hand. */
export const repairProfile = (saved) => {
  if (saved?.v !== 1) return null;
  const blank = emptyProfile();
  const profile = Object.fromEntries(Object.keys(blank).map((key) => [key, saved[key] ?? blank[key]]));

  profile.name = String(profile.name || "").slice(0, NAME_LENGTH);
  profile.c = CREST_COLORS.includes(profile.c) ? profile.c : blank.c;
  profile.e = EMBLEMS[profile.e] ? profile.e : 0;
  profile.pos = String(profile.pos || "").slice(0, 40);
  profile.coins = Math.round(count(profile.coins));
  profile.won = count(profile.won);
  profile.best = Math.max(count(profile.best), count(profile.run));
  profile.fives = list(profile.fives).filter(isWeek);
  profile.log = list(profile.log);
  profile.calls = list(profile.calls).filter(isCall);
  profile.f = Array.isArray(profile.f) ? profile.f : null;
  profile.seen = cleanViews(profile.seen);

  // Clubs from before profiles existed: a name or a finished week makes a member.
  profile.m = saved.m === undefined ? !!profile.name.trim() || profile.fives.length > 0 : !!saved.m;
  if (profile.m && !profile.name.trim()) profile.name = "Member";

  // Coins staked in a game that no longer exists, or on a team that left, come back.
  profile.coins += count(saved.ride?.stake);
  if (profile.five && !FIVE_SPOTS.every(([spot]) => teamBySlug(profile.five.p?.[spot]))) {
    profile.coins += count(profile.five.stake);
    profile.five = null;
  }
  return profile;
};

const followTeams = (slugs) => {
  session.followed = new Set(slugs.filter(teamBySlug));
  save("followed", [...session.followed]);
};

// ---- Saving ----

let saveTimer = 0;

const cloudCopy = (profile) => ({ s: JSON.stringify(profile), at: profile.at });

export const saveProfile = () => {
  session.profile.at = Date.now();
  save("profile", session.profile);
  page.profileChanged();
  if (!session.cloudDoc || !session.profile.m) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    session.cloudDoc
      .set(cloudCopy(session.profile))
      .catch((error) => reportProblem("could not save the club to the account", error));
    if (live.database) saveLeaderboardCard();
  }, SAVE_DELAY);
};

export const saveFollowed = () => {
  save("followed", [...session.followed]);
  if (!session.profile.m) return;
  session.profile.f = [...session.followed];
  saveProfile();
};

/**
 * Notes the first time a company's page is opened. The saved time stays as it was, so a page opened
 * before the account connects can't pass for a newer profile than the one kept there.
 */
export const recordView = (team) => {
  const { profile } = session;
  if (profile.seen[team.slug]) return;
  profile.seen[team.slug] = todayEastern();
  if (session.cloudDoc && profile.m) saveProfile();
  else save("profile", profile);
};

// ---- Coins and levels ----

const levelFor = (won) => LEVELS.findLastIndex(([, needed]) => won >= needed);

export const levelName = (won) => LEVELS[levelFor(won)][0];

/** Guests stay on the first level. */
export const levelIndex = () => (session.profile.m ? levelFor(session.profile.won) : 0);

export const stakeSizes = () => {
  const sizes = STAKE_SIZES[levelIndex()];
  return session.profile.coins < sizes[0] ? STAKE_SIZES[0] : sizes;
};

const LOG_LENGTH = 40;

export const logCoins = (text, amount) => {
  session.profile.log = [{ d: todayEastern(), t: text, a: amount }, ...session.profile.log].slice(
    0,
    LOG_LENGTH,
  );
};

/** Pays in or takes out coins. Only profit counts toward the next level. */
export const addCoins = (amount, text, profit = 0) => {
  const before = levelIndex();
  session.profile.coins = Math.max(0, session.profile.coins + Math.round(amount));
  if (profit > 0) session.profile.won += Math.round(profit);
  logCoins(text, Math.round(amount));
  saveProfile();
  page.profileChanged(true);
  if (levelIndex() > before) setTimeout(page.promoted, 450);
};

// ---- Daily pay ----

export const canClaim = () => session.profile.day !== todayEastern();

const claimedYesterday = () => session.profile.day === shiftDay(todayEastern(), -1);

export const claimAmount = () => {
  if (!session.profile.m) return DAILY_PAY;
  return DAILY_PAY + STREAK_BONUS * Math.min(5, claimedYesterday() ? session.profile.run : 0);
};

export const claimDailyPay = () => {
  if (!canClaim()) return;
  const { profile } = session;
  const amount = claimAmount();
  profile.run = claimedYesterday() ? profile.run + 1 : 1;
  profile.best = Math.max(profile.best, profile.run);
  profile.day = todayEastern();
  addCoins(amount, `Daily bonus, day ${profile.run}`);
};

// ---- Creating, logging in and out, deleting ----

export const clubName = () => (session.profile.m && session.profile.name) || "Guest";

export const createProfile = (name) => {
  const { profile } = session;
  const before = levelIndex();
  profile.name = cleanName(name);
  profile.m = true;
  if (!profile.j) {
    profile.j = todayEastern();
    profile.coins += SIGNING_BONUS;
    logCoins("Welcome bonus", SIGNING_BONUS);
  }
  profile.f = [...session.followed];
  session.savedElsewhere = null;
  forget("staysGuest");
  forget("loggedOut");
  saveProfile();
  if (levelIndex() > before) setTimeout(page.promoted, 900);
};

/** Reopens the profile that was logged out of in this browser. */
export const logIn = (profile) => {
  session.profile = profile;
  session.savedElsewhere = null;
  forget("staysGuest");
  forget("loggedOut");
  if (profile.f) followTeams(profile.f);
  saveProfile();
};

/** Ties this browser to an account that has just been signed in to. */
export const openAccount = ({ id, email }, store) => {
  // What's here may belong to whoever used this browser last. A guest's coins can come along.
  if (session.profile.m && load("owner") !== id) {
    session.profile = emptyProfile();
    followTeams([]);
  }
  save("owner", id);
  forget("staysGuest");
  session.userId = id;
  session.account = { email };
  session.cloudDoc = store;
};

/** Back to being a guest. The profile stays with the account. */
export const closeAccount = () => {
  clearTimeout(saveTimer);
  session.account = null;
  session.cloudDoc = null;
  session.userId = "";
  session.profile = emptyProfile();
  followTeams([]);
  saveProfile();
};

/** Saves the club first, to the account if there is one, so logging out can't lose anything. */
export const logOut = async () => {
  clearTimeout(saveTimer);
  const { profile } = session;
  if (session.cloudDoc) await session.cloudDoc.set(cloudCopy(profile));
  else save("loggedOut", profile);
  if (session.account) {
    closeAccount();
    return;
  }
  session.savedElsewhere = profile;
  session.profile = emptyProfile();
  save("staysGuest", 1);
  followTeams([]);
  saveProfile();
};

/** Deletes the account first. If that fails, nothing here is touched. */
export const deleteProfile = async () => {
  clearTimeout(saveTimer);
  await session.cloudDoc?.delete();
  if (session.account) {
    closeAccount();
    return;
  }
  if (session.userId) await live.database.doc(`clubs/${session.userId}`).delete();
  session.lastCard = "";
  session.savedElsewhere = null;
  session.profile = emptyProfile();
  forget("loggedOut");
  saveProfile();
};

/** A saved club logs itself in on a new device, unless this browser chose to stay a guest. */
export const receiveCloudProfile = (saved) => {
  let profile = null;
  try {
    profile = repairProfile(JSON.parse(saved.s));
  } catch (error) {
    reportProblem("the club saved to the account is unreadable", error);
  }
  if (!profile) return false;
  const mine = session.profile;
  if (load("staysGuest") && !mine.m) {
    if (profile.m) session.savedElsewhere = profile;
    return true;
  }
  const isNewer = Number(saved.at) > mine.at;
  if (!isNewer && !(profile.m && !mine.m)) return false;

  profile.seen = mergeViews(profile.seen, mine.seen);
  session.profile = profile;
  if (profile.f) followTeams(profile.f);
  save("profile", profile);
  return true;
};

/** Sends this device's club to the account when it is the newer one. */
export const sendProfileIfNewer = (savedAt) => {
  const { profile } = session;
  if (!profile.m || !(profile.at > (Number(savedAt) || 0))) return;
  session.cloudDoc
    .set(cloudCopy(profile))
    .catch((error) => reportProblem("could not save the club to the account", error));
};

// ---- Leaderboard ----

export const callRecord = () => {
  const decided = session.profile.calls.filter((call) => call.done && !call.push);
  let run = 0;
  let best = 0;
  for (const call of decided.toReversed()) {
    run = call.ok ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { n: decided.length, ok: decided.filter((call) => call.ok).length, run, best };
};

/** The public part of a club: what others see on the leaderboard. */
export const myCard = () => {
  const { profile } = session;
  const record = callRecord();
  return {
    n: profile.name.slice(0, NAME_LENGTH),
    c: profile.c,
    s: profile.s % 4,
    e: profile.e,
    won: profile.won,
    ok: record.ok,
    calls: record.n,
    weeks: profile.fives.length,
    firsts: profile.fives.filter((week) => week.n === 1).length,
  };
};

const saveLeaderboardCard = () => {
  const { profile, userId } = session;
  if (!live.database || !userId || !profile.m || !profile.name.trim()) return;
  const card = myCard();
  const text = JSON.stringify(card);
  if (text === session.lastCard) return;
  session.lastCard = text;
  live.database
    .doc(`clubs/${userId}`)
    .set({ ...card, at: Date.now() })
    .catch((error) => {
      session.lastCard = "";
      reportProblem("could not update the leaderboard", error);
    });
};

/** Other people's cards are outside data, so every field is checked. */
export const receiveClubs = (snapshot) => {
  session.rivals = snapshot.docs
    .map((entry) => {
      const card = entry.data() || {};
      return {
        id: entry.id,
        n: cleanName(card.n),
        c: CREST_COLORS.includes(card.c) ? card.c : CREST_COLORS[0],
        s: Math.round(count(card.s)) % 4,
        e: EMBLEMS[card.e] ? Number(card.e) : 0,
        won: count(card.won),
        ok: count(card.ok),
        calls: count(card.calls),
        weeks: count(card.weeks),
        firsts: count(card.firsts),
      };
    })
    .filter((club) => club.n)
    .sort((a, b) => b.won - a.won || a.n.localeCompare(b.n));
  page.redrawPlay();
};
