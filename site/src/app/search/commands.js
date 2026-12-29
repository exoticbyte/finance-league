import { conferenceBySlug } from "../../data/league.js";
import { rankedTeams } from "../../data/ranking.js";
import { find, scrollBehavior } from "../../lib/dom.js";
import { capitalize, plural } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { navigate } from "../../lib/navigation.js";
import { market } from "../../market/state.js";
import { openDesk } from "../../pages/play/desk.js";
import { matchesFilter } from "../../pages/screener.js";
import { COMMAND_ICONS } from "../../ui/icons.js";
import { ui } from "../state.js";
import { findConferences, findEntries, findTeam, matchesName } from "./find.js";
import { parseFilter } from "./parse-filter.js";
import { previewFilter, previewMatchup, previewTeam, previewTitle } from "./previews.js";

// Turns what someone types into things they can do: open a team, compare two,
// place a trade, filter the standings.
/** [name, address, shortcut pressed after G] */
export const PAGE_COMMANDS = [
  ["Home", "#home", "h"],
  ["Playoffs", "#playoffs", "b"],
  ["Standings", "#standings", "s"],
  ["Head to Head", "#compare", "c"],
  ["The Wire", "#wire", "w"],
  ["Trading Desk", "#play-calls", "t"],
  ["Earnings Picks", "#play-gameday", "g"],
  ["Fantasy Five", "#play-five", "f"],
  ["Profile", "#play-profile", "p"],
  ["Following", "#following", ""],
  ["Sources", "#about", ""],
];

const EXAMPLES = [
  ["visa vs mastercard", COMMAND_ICONS.vs],
  ["insurers growing over 5%", COMMAND_ICONS.screen],
  ["short coinbase", COMMAND_ICONS.dn],
  ["revenue over $20b", COMMAND_ICONS.screen],
];

// Every command: { group, name, detail, run(), preview(), and one of icon, team or conference }

const pageCommand = ([name, address, key]) => ({
  group: "Pages",
  icon: COMMAND_ICONS.page,
  name,
  detail: key ? `G then ${key.toUpperCase()}` : "",
  run: () => navigate(address),
  preview: () => previewTitle(name),
});

const exampleCommand = ([text, icon]) => ({
  group: "Examples",
  icon,
  name: text,
  detail: "",
  fill: text, // choosing it types it in, instead of running it
  preview: () => commandsFor(text)[0]?.preview() || "",
});

const teamCommand = ({ team, name, detail, isPerson }) => ({
  group: isPerson ? "People" : "Teams",
  team,
  name,
  detail,
  run: () => navigate(`#${team.slug}`),
  preview: () => previewTeam(team),
});

const conferenceCommand = (conference) => ({
  group: "Conferences",
  conference,
  name: conference.name,
  detail: plural(conference.teams.length, "team"),
  run: () => navigate(`#${conference.slug}`),
  preview: () =>
    html`${previewTitle(conference.name)}${previewFilter({ ranges: {}, conferences: [conference.slug] })}`,
});

const openFilter = (filter) => {
  ui.filter = filter;
  ui.standingsView = "teams";
  market.showPrices = false;
  navigate("#standings");
  setTimeout(() => find("#screener")?.scrollIntoView({ behavior: scrollBehavior(), block: "start" }), 420);
};

const filterCommand = (name, detail, filter) => ({
  group: "Screener",
  icon: COMMAND_ICONS.screen,
  name,
  detail,
  run: () => openFilter(filter),
  preview: () => previewFilter(filter),
});

// ---- Reading the query ----

const matchup = (query) => {
  const [, first, second] =
    query.match(/^(?:compare\s+)?(.+?)\s+(?:vs?\.?|versus|against|or|and)\s+(.+)$/) || [];
  if (!first) return [];
  const a = findTeam(first, (team) => team.stats);
  const b = findTeam(second, (team) => team.stats && team !== a);
  if (!a || !b) return [];
  return [
    {
      group: "Matchup",
      icon: COMMAND_ICONS.vs,
      name: `${a.name} vs ${b.name}`,
      detail: "Head to Head",
      run: () => navigate(`#compare-${a.slug}--${b.slug}`),
      preview: () => previewMatchup(a, b),
    },
  ];
};

const TRADES = {
  long: ["Long", "px"],
  buy: ["Long", "px"],
  short: ["Short", "px"],
  sell: ["Short", "px"],
  over: ["Over", "rev"],
  under: ["Under", "rev"],
};

const trade = (query) => {
  const [, word, name] = query.match(/^(long|buy|short|sell|over|under)\s+(?:on\s+)?([a-z].*)$/) || [];
  if (!word) return [];
  const [side, kind] = TRADES[word];
  const team = findTeam(name, (option) => option.stats && (kind === "rev" || option.ticker));
  if (!team) return [];
  return [
    {
      group: "Trade",
      icon: side === "Long" || side === "Over" ? COMMAND_ICONS.up : COMMAND_ICONS.dn,
      name: `${side} ${team.name}`,
      detail: "Trading Desk",
      run: () => openDesk(team, kind),
      preview: () => previewTeam(team),
    },
  ];
};

const typedFilter = (query) => {
  const parsed = parseFilter(query);
  if (!parsed) return [];
  const { filter, rules } = parsed;
  const names = filter.conferences.map((slug) => conferenceBySlug(slug).name);
  const name = names.length ? `${names.join(" and ")}, ${rules}` : capitalize(rules);
  const count = rankedTeams.filter((team) => matchesFilter(team, filter)).length;
  return [filterCommand(name, plural(count, "team"), filter)];
};

export const commandsFor = (text) => {
  const query = text.trim().toLowerCase();
  if (!query) return [...EXAMPLES.map(exampleCommand), ...PAGE_COMMANDS.slice(1, 8).map(pageCommand)];

  const entries = findEntries(query);
  const teamCommands = entries
    .filter((entry) => !entry.isPerson)
    .slice(0, 5)
    .map(teamCommand);
  const personCommands = entries
    .filter((entry) => entry.isPerson)
    .slice(0, 4)
    .map(teamCommand);
  const conferenceCommands = findConferences(query).map(conferenceCommand);
  // "Insur" most likely means the conference, "ins" could be anything.
  const conferencesFirst = query.length > 2 && !!conferenceCommands[0]?.name.toLowerCase().startsWith(query);

  return [
    ...matchup(query),
    ...trade(query),
    ...typedFilter(query),
    ...(conferencesFirst
      ? [...conferenceCommands, ...teamCommands]
      : [...teamCommands, ...conferenceCommands]),
    ...personCommands,
    ...PAGE_COMMANDS.filter(([name]) => matchesName(name, query)).map(pageCommand),
  ];
};
