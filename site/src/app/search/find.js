import { conferenceBySlug, conferences, teams } from "../../data/league.js";

// Finds teams, people and conferences from what someone types.
let index = [];

/** Lists everything that can be searched. Run again when lineups change. */
export const buildSearchIndex = () => {
  const teamEntries = teams.map((team) => {
    const conference = conferenceBySlug(team.conference).name;
    return {
      team,
      name: team.name,
      detail: `${team.ticker || "Private"} · ${conference}`,
      words: `${team.name} ${team.ticker} ${team.code} ${team.tagline} ${conference}`.toLowerCase(),
    };
  });
  const personEntries = teams.flatMap((team) => {
    const byName = new Map([...team.people, ...team.moves].map((person) => [person.name, person]));
    return [...byName.values()].map((person) => ({
      team,
      isPerson: true,
      name: person.name,
      detail: `${person.role}, ${team.name}`,
      words: `${person.name} ${person.role}`.toLowerCase(),
    }));
  });
  index = [...teamEntries, ...personEntries];
};

const startsAnyWord = (name, query) => name.split(/[\s.]+/).some((word) => word.startsWith(query));

const scoreTeam = (team, query) => {
  const name = team.name.toLowerCase();
  const codes = [team.ticker, team.code].map((code) => (code || "").toLowerCase());
  if (!query) return 0;
  if (codes.includes(query) || name === query) return 5;
  if (name.startsWith(query)) return 4;
  if (startsAnyWord(name, query)) return 3;
  return query.length > 2 && name.includes(query) ? 2 : 0;
};

const scoreEntry = ({ team, name, isPerson }, query) => {
  const lowerName = name.toLowerCase();
  const nameScore = lowerName.startsWith(query)
    ? 3
    : startsAnyWord(lowerName, query)
      ? 2
      : lowerName.includes(query)
        ? 1
        : 0;
  return Math.max(nameScore, isPerson ? 0 : scoreTeam(team, query) + 0.5);
};

/** The one team that fits best, among those allowed. */
export const findTeam = (text, isAllowed = () => true) => {
  const query = text.trim().toLowerCase();
  const [best] = teams
    .filter(isAllowed)
    .map((team) => ({ team, score: scoreTeam(team, query) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || (a.team.rank || 999) - (b.team.rank || 999));
  return best?.team;
};

/** Teams and people whose words all match, best first. */
export const findEntries = (query) => {
  const words = query.split(/\s+/);
  return index
    .filter((entry) => words.every((word) => entry.words.includes(word)))
    .map((entry) => ({ entry, score: scoreEntry(entry, query) }))
    .sort((a, b) => b.score - a.score)
    .map(({ entry }) => entry);
};

export const matchesName = (name, query) => {
  const lowerName = name.toLowerCase();
  return lowerName.startsWith(query) || lowerName.split(" ").some((word) => word.startsWith(query));
};

export const findConferences = (query) =>
  conferences.filter(({ name }) => matchesName(name, query)).slice(0, 2);
