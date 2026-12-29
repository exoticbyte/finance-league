import { conferenceBySlug } from "../../data/league.js";
import { whatsNext } from "../../data/legacy.js";
import { newsFor } from "../../data/news.js";
import { chiefExecutive } from "../../data/people.js";
import { rankedTeams } from "../../data/ranking.js";
import { copyText } from "../../lib/clipboard.js";
import { externalLink } from "../../lib/dom.js";
import { formatMoney, formatPercent, formatQuarter, ordinal } from "../../lib/format.js";
import { html } from "../../lib/html.js";

// The company snapshot: the figures, people, plans and news already on its page, in one place to copy.
// Every entry is [name, lines], and every line is [text, address of the story].
const NEWS_SHOWN = 3;

const growthLine = ({ stats, conference: slug }) => {
  const { name, typicalGrowth } = conferenceBySlug(slug);
  const median = typicalGrowth === null ? "" : ` The ${name} median is ${formatPercent(typicalGrowth)}.`;
  return `${formatMoney(stats.revenue)} in ${formatQuarter(stats.quarterEnd)}, ${formatPercent(stats.yearGrowth)} year over year.${median}`;
};

const rankLine = (team) => {
  const { name, ranked } = conferenceBySlug(team.conference);
  return `${ordinal(team.conferenceRank)} of ${ranked.length} in ${name} and ${ordinal(team.rank)} of ${rankedTeams.length} overall on revenue growth.`;
};

const incomeLine = ({ income }) => `${income.map(({ name }) => name).join(", ")}.`;

const leaderLine = (team) => {
  const { name, role, since } = chiefExecutive(team);
  return `${name}, ${role}${since ? `, since ${since}` : ""}.`;
};

const entries = (team) => {
  const news = newsFor(team).slice(0, NEWS_SHOWN);
  const plans = whatsNext(team).filter(({ url }) => url?.startsWith("https:"));
  return [
    ...(team.stats
      ? [
          ["Revenue", [[growthLine(team)]]],
          ["Position", [[rankLine(team)]]],
        ]
      : []),
    ["Business Lines", [[incomeLine(team)]]],
    ["Leadership", [[leaderLine(team)]]],
    ...(plans.length ? [["Upcoming", plans.map(({ when, text, url }) => [`${when}: ${text}`, url])]] : []),
    ...(news.length ? [["Recent News", news.map(({ title, url }) => [title, url])]] : []),
  ];
};

const line = ([text, url]) => html`<dd>${url?.startsWith("https:") ? externalLink(url, text) : text}</dd>`;

export const companySnapshot = (team) =>
  html`<section class="snapshot">
    <div class="section-header">
      <h3 class="display">Company Snapshot</h3>
      <button class="button small" data-copy-snapshot>Copy</button>
    </div>
    <dl class="key-values">
      ${entries(team).map(
        ([name, lines]) =>
          html`<div>
            <dt>${name}</dt>
            ${lines.map(line)}
          </div>`,
      )}
    </dl>
  </section>`;

export const copySnapshot = async (button, team) => {
  const lines = entries(team).map(([name, texts]) => `${name}: ${texts.map(([text]) => text).join("; ")}`);
  const copied = await copyText([team.name, "", ...lines].join("\n"));
  button.textContent = copied ? "Copied" : "Copying Blocked";
  setTimeout(() => (button.textContent = "Copy"), 1800);
};
