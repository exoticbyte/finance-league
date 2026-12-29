import { CREST_COLORS, STARTING_COINS } from "./rules.js";

/**
 * A new club. This is the saved format, so the short names can't change:
 * people's clubs are already stored with them.
 */
export const emptyProfile = () => ({
  v: 1, // version of this format
  m: false, // member: true once a profile exists, false for a guest
  j: "", // day joined
  at: 0, // last saved, in milliseconds

  name: "",
  c: CREST_COLORS[0], // crest color
  s: 0, // crest pattern
  e: 0, // crest emblem
  pos: "", // position on the scouting report

  coins: STARTING_COINS,
  won: 0, // career winnings, which set the level
  log: [], // latest coin movements: { d: day, t: text, a: amount }

  day: "", // last day the daily pay was claimed
  run: 0, // days claimed in a row
  best: 0, // longest run

  // Trading desk and Game Day. Each call: { id, t: team, k: "px" | "rev", dir: "W" | "L",
  // stake, at, x: payout multiple, line: starting price, due | after, done: day settled, ok, push, end }
  calls: [],

  draft: {}, // Fantasy Five spots being filled
  cap: "", // captain's spot in the draft
  five: null, // the week being played
  fives: [], // past weeks

  f: null, // followed teams

  seen: {}, // team -> the day its page was first opened
});

/** The visitor's own club and anything tied to this visit. */
export const session = {
  profile: emptyProfile(),
  followed: new Set(),
  userId: "",
  account: null, // { email } when signed in on the public site
  cloudDoc: null, // where the club is saved when signed in
  savedElsewhere: null, // a profile that was logged out of, ready to log back in to
  lastCard: "", // the leaderboard entry last sent
  rivals: [], // everyone else on the leaderboard
  stake: 50,
  fiveCheckedAt: 0,
};
