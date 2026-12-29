import { ordinal } from "../lib/format.js";
import { teams } from "./league.js";

// Questions about a team's leaders.
export const chiefExecutive = (team) =>
  team.people.find(({ role }) => /chief exec|\bceo\b/i.test(role) && !/next|former|until/i.test(role)) ||
  team.people[0];

/** Whole years in the job, or null when the start isn't published. */
export const yearsInRole = ({ since }) =>
  since ? Math.max(0, new Date().getFullYear() - Number(since)) : null;

const SEATS = {
  CEO: "Chief Executives",
  CFO: "Finance Chiefs",
  COO: "Operations Chiefs",
  CHRO: "Heads of People",
  CTO: "Technology Chiefs",
};

const FEWEST_PEERS = 10;

/** "Longest-Serving of 60 Chief Executives", for the top quarter of a seat. */
export const tenureLabel = ({ code, since }) => {
  if (!since || !SEATS[code]) return "";
  const peers = teams.flatMap((team) => team.people).filter((person) => person.code === code && person.since);
  const place = 1 + peers.filter((person) => Number(person.since) < Number(since)).length;
  if (peers.length < FEWEST_PEERS || place > Math.ceil(peers.length / 4)) return "";
  const rank = place === 1 ? "Longest-Serving" : `${ordinal(place)} Longest`;
  return `${rank} of ${peers.length} ${SEATS[code]}`;
};
