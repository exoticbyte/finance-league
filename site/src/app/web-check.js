import { askWebForList, searchErrorText } from "../data/ask-web.js";
import { teamBySlug, teams } from "../data/league.js";
import { cleanNews } from "../data/news.js";
import { rankedTeams } from "../data/ranking.js";
import { session } from "../games/state.js";
import { shiftDay, todayLocal } from "../lib/dates.js";
import { find } from "../lib/dom.js";
import { render } from "../lib/html.js";
import { reportProblem } from "../lib/report.js";
import { webCheckResults } from "../ui/feed.js";
import { live, ui } from "./state.js";

// "Search the Web" on The Wire and team pages: a fresh look for one team, or for many.
const DAYS_BACK = 14;
const MOST_TEAMS = 30;
const TOP_TEAMS = 25;

const teamsToCheck = () => {
  const followed = teams.filter((team) => session.followed.has(team.slug));
  if (followed.length) return followed.slice(0, MOST_TEAMS);
  return [...rankedTeams].sort((a, b) => b.stats.revenue - a.stats.revenue).slice(0, TOP_TEAMS);
};

const writeQuestion = (team, from, today) => {
  const who = team
    ? `${team.name}${team.ticker ? ` (ticker ${team.ticker})` : ""}, a finance company`
    : `these finance companies: ${teamsToCheck()
        .map(({ name, slug }) => `${name} [${slug}]`)
        .join(", ")}`;
  return [
    `Today is ${today}. Search the web for news about ${who}, published between ${from} and ${today}.`,
    "Prefer leadership changes, deals, lawsuits, rulings, layoffs, outages, results and product launches.",
    "Skip opinion, stock picks, price targets and anything you cannot date.",
    `Answer with only a JSON array of up to ${team ? 5 : 10} items, newest first, each`,
    `{"slug":"${team ? team.slug : "the bracketed id"}","date":"YYYY-MM-DD",`,
    '"title":"one plain sentence in your own words, under 16 words","source":"outlet name",',
    '"url":"the exact link from your search results"}. If nothing fits, answer [].',
  ].join(" ");
};

const renderCheck = (slug) => {
  const box = find("#fresh");
  if (box && (ui.openTeam || "") === slug) render(box, webCheckResults(teamBySlug(slug)));
  const button = find("[data-web-check]");
  if (button) button.disabled = !!live.checkingSlug;
};

// The same story always gets the same id, so saving it twice changes nothing.
const headlineId = ({ team, date, url }) => {
  let hash = 7;
  for (const character of url) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return `${team.slug}-${date.replaceAll("-", "")}-${hash.toString(36)}`;
};

const shareHeadlines = async (items, today) => {
  if (!live.database) return;
  const isKnown = (item) =>
    live.headlines.some((other) => other.url === item.url && other.team === item.team);
  for (const item of items.filter((found) => !isKnown(found))) {
    const { team, date, title, source, url } = item;
    await live.database
      .doc(`headlines/${headlineId(item)}`)
      .set({ slug: team.slug, date, title, source, url, added: today });
  }
};

const checkWeb = async (slug) => {
  if (!live.webSearch || live.checkingSlug) return;
  const team = teamBySlug(slug);
  const today = todayLocal();
  const from = shiftDay(today, -DAYS_BACK);
  live.checkingSlug = `${slug}!`; // never empty, even when every team is being checked
  renderCheck(slug);
  try {
    const rows = await askWebForList(writeQuestion(team, from, today));
    const items = cleanNews(rows.map((row) => ({ ...row, slug: team ? team.slug : row.slug }))).filter(
      ({ date }) => date >= from && date <= today,
    );
    live.webChecks[slug] = { items };
    // Only the owner may add to the shared headlines. For everyone else this is refused, which is expected.
    shareHeadlines(items, today).catch((error) => reportProblem("the headlines were not shared", error));
  } catch (error) {
    reportProblem("the web check failed", error);
    live.webChecks[slug] = { error: searchErrorText(error) };
  }
  live.checkingSlug = "";
  renderCheck(slug);
};

export const checkClicks = { "[data-web-check]": (button) => checkWeb(button.dataset.webCheck) };
