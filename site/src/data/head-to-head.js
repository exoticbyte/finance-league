import { formatQuarter } from "../lib/format.js";
import { league, teamBySlug, teams } from "./league.js";
import { growthInQuarter, hasLiveGrowth, rankedTeams } from "./ranking.js";

// Any two ranked teams, side by side.
/** False once anything has come in that the SQL run didn't see. */
export const sqlIsCurrent = () =>
  !hasLiveGrowth && teams.every((team) => !team.stats || team.result?.quarterEnd === team.stats.quarterEnd);

/** A winning streak as a positive number, a losing one as negative. */
export const signedStreak = ({ stats }) => Number(stats.streak.slice(1)) * (stats.streak[0] === "W" ? 1 : -1);

export const winShare = (team) => team.stats.wins / (team.quarters.length - 1);

/** How many of six categories the first team wins. sql/09 does the same count. */
export const headToHeadWins = (a, b) => {
  if (a === b) return 0;
  const { order, wins } = league.headToHead;
  if (sqlIsCurrent() && wins[a.slug] && wins[b.slug]) return Number(wins[a.slug][order.indexOf(b.slug)]);
  const pairs = [
    [a.stats.revenue, b.stats.revenue],
    [a.stats.yearGrowth, b.stats.yearGrowth],
    [a.stats.quarterGrowth, b.stats.quarterGrowth],
    [signedStreak(a), signedStreak(b)],
    [winShare(a), winShare(b)],
    [b.rank, a.rank], // a lower rank is better
  ];
  return pairs.filter(([mine, theirs]) => mine > theirs).length;
};

/** Growth in the last four quarters both teams can be compared on. */
export const recentRivalQuarters = (a, b) =>
  a.quarters
    .map((quarter) => formatQuarter(quarter.end))
    .map((season) => ({
      season,
      a: growthInQuarter(a, season)?.growth,
      b: growthInQuarter(b, season)?.growth,
    }))
    .filter((row) => row.a !== undefined && row.b !== undefined)
    .slice(-4);

/** Who a ranked team is measured against: its named rival, or the best of its conference. */
export const mainRival = (team) => {
  const rival = teamBySlug(team.rival);
  if (rival?.stats) return rival;
  const others = rankedTeams.filter((other) => other !== team);
  return others.find((other) => other.conference === team.conference) || others[0];
};
