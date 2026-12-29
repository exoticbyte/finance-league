import { shiftQuarter } from "../lib/format.js";
import { sqlIsCurrent } from "./head-to-head.js";
import { conferences, league, teamBySlug } from "./league.js";
import { currentSeason, seasonTable } from "./ranking.js";

// The playoffs: 16 teams, single elimination, best of three categories.
// A bracket: { rounds: [[game, ...], ...], champion, firstOut, upsets }
// A game: { a, b, categories: [1 | 0 | -1, ...], pointsA, pointsB, winner, loser }
/** [field, name]. All three are points above or below the team's own conference. */
export const CATEGORIES = [
  ["margin", "Past Year"],
  ["quarterMargin", "Last Quarter"],
  ["winMargin", "Quarters Won"],
];

export const ROUND_NAMES = ["Round of 16", "Quarterfinals", "Semifinals", "Final"];

const FIELD_SIZE = 16;
const FEWEST_RIVALS = 3; // a conference this size sends its leader

// Seeds that meet in the first round, in bracket order: 1 and 2 can only meet in the final.
const FIRST_ROUND = [
  [1, 16],
  [8, 9],
  [5, 12],
  [4, 13],
  [6, 11],
  [3, 14],
  [7, 10],
  [2, 15],
];

export const recentSeasons = () => [
  shiftQuarter(currentSeason, -2),
  shiftQuarter(currentSeason, -1),
  currentSeason,
];

const compareCategories = (a, b) => CATEGORIES.map(([field]) => Math.sign(a[field] - b[field]));

const finish = (rounds, firstOut) => ({
  rounds,
  firstOut,
  champion: rounds.at(-1)[0].winner,
  upsets: rounds.flat().filter((game) => game.winner.seed > game.loser.seed),
});

// SQL has already played every season in the database. sql/08_bracket.sql follows the same rules.
const bracketFromSql = (season) => {
  const saved = league.brackets[season];
  if (!saved || !sqlIsCurrent()) return null;
  const withTeam = (entry) => ({ ...entry, team: teamBySlug(entry.team) });
  const bySeed = new Map(saved.field.map((entry) => [entry.seed, withTeam(entry)]));
  const rounds = saved.rounds.map((games) =>
    games.map(({ seedA, seedB, pointsA, pointsB, winner }) => {
      const [a, b] = [bySeed.get(seedA), bySeed.get(seedB)];
      return {
        a,
        b,
        categories: compareCategories(a, b),
        pointsA,
        pointsB,
        winner: bySeed.get(winner),
        loser: winner === seedA ? b : a,
      };
    }),
  );
  return finish(rounds, saved.firstOut.map(withTeam));
};

const playGame = (a, b) => {
  const categories = compareCategories(a, b);
  const pointsA = categories.filter((result) => result > 0).length;
  const pointsB = categories.filter((result) => result < 0).length;
  const isAWinner = pointsA === pointsB ? a.seed < b.seed : pointsA > pointsB;
  const [winner, loser] = isAWinner ? [a, b] : [b, a];
  return { a, b, categories, pointsA, pointsB, winner, loser };
};

// Every conference with a real race sends its leader. The best of the rest fill the field.
const pickField = (lines) => {
  const leaders = conferences
    .map(({ slug }) => lines.filter((line) => line.team.conference === slug))
    .filter((members) => members.length >= FEWEST_RIVALS)
    .map(([leader]) => leader);
  const others = lines.filter((line) => !leaders.includes(line));
  const openSpots = FIELD_SIZE - leaders.length;
  const field = [...leaders, ...others.slice(0, openSpots)]
    .sort((a, b) => lines.indexOf(a) - lines.indexOf(b))
    .map((line, index) => ({ ...line, seed: index + 1 }));
  return { field, firstOut: others.slice(openSpots, openSpots + 4) };
};

/** The bracket for a season, or null when too few teams have reported. */
export const bracketFor = (season) => {
  const saved = bracketFromSql(season);
  if (saved) return saved;
  const { field, firstOut } = pickField(seasonTable(season).lines);
  if (field.length < FIELD_SIZE) return null;
  const rounds = [FIRST_ROUND.map(([a, b]) => playGame(field[a - 1], field[b - 1]))];
  while (rounds.at(-1).length > 1) {
    const winners = rounds.at(-1).map((game) => game.winner);
    const pairs = Array.from({ length: winners.length / 2 }, (_, index) =>
      winners.slice(2 * index, 2 * index + 2),
    );
    rounds.push(pairs.map(([a, b]) => playGame(a, b)));
  }
  return finish(rounds, firstOut);
};
