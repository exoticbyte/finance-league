import { chiefExecutive } from "../../data/people.js";
import { rankedTeams } from "../../data/ranking.js";
import { teamColors } from "../../lib/color.js";
import {
  formatMoney,
  formatPercent,
  formatPoints,
  formatPrice,
  plural,
  toneClass,
} from "../../lib/format.js";
import { html, listOr } from "../../lib/html.js";
import { quoteFor } from "../../market/quotes.js";
import { matchesFilter } from "../../pages/screener.js";
import { bannerArt, crest, sparkline } from "../../ui/crest.js";

// The panel beside the search results.
const teamNumbers = (team) => {
  const quote = quoteFor(team);
  const rows = [
    ["League Rank", `#${team.rank}`],
    ["Revenue", formatMoney(team.stats.revenue)],
    ["Growth", formatPercent(team.stats.yearGrowth), toneClass(team.stats.yearGrowth)],
    ["Vs Conference", formatPoints(team.stats.margin), toneClass(team.stats.margin)],
    ...(quote ? [["Share Price", formatPrice(quote.price)]] : []),
  ];
  return html`<dl>
      ${rows.map(
        ([label, value, tone = ""]) =>
          html`<div>
            <dt>${label}</dt>
            <dd class="${tone}">${value}</dd>
          </div>`,
      )}
    </dl>
    ${sparkline(team, 220, 54)}`;
};

export const previewTeam = (team) => {
  const boss = chiefExecutive(team);
  return html`<div class="preview-banner" style="${teamColors(team)}">
      <div class="hero-art">${bannerArt(team, false)}</div>
    </div>
    <h3 class="display">${team.name}</h3>
    <p>${team.tagline}</p>
    ${team.stats ? teamNumbers(team) : html`<p>Private, Not Ranked</p>`}
    ${boss ? html`<p class="preview-leader">CEO <b>${boss.name}</b></p>` : ""}`;
};

export const previewMatchup = (first, second) => {
  const row = (label, measure, format) => {
    const [a, b] = [first.stats[measure], second.stats[measure]];
    return html`<div class="preview-row">
      <b class="${a >= b ? "winner" : ""}">${format(a)}</b><span>${label}</span
      ><b class="${b >= a ? "winner" : ""}">${format(b)}</b>
    </div>`;
  };
  return html`<div class="preview-versus">${crest(first, "large")}<i>vs</i>${crest(second, "large")}</div>
    <h3 class="display">${first.name} vs ${second.name}</h3>
    ${row("Revenue", "revenue", (value) => formatMoney(value))}
    ${row("Past Year", "yearGrowth", (value) => formatPercent(value))}
    ${row("Last Quarter", "quarterGrowth", (value) => formatPercent(value))}`;
};

const SHOWN = 6;

export const previewFilter = (filter) => {
  const found = rankedTeams.filter((team) => matchesFilter(team, filter));
  const row = (team) =>
    html`<li>
      ${crest(team, "small")}<b>${team.name}</b
      ><em class="${toneClass(team.stats.yearGrowth)}">${formatPercent(team.stats.yearGrowth)}</em>
    </li>`;
  return html`<h3 class="display">${plural(found.length, "Team")}</h3>
    <ul class="preview-teams">
      ${listOr(found.slice(0, SHOWN).map(row), html`<li>No matches</li>`)}
    </ul>
    ${found.length > SHOWN ? html`<p>${found.length - SHOWN} More</p>` : ""}`;
};

export const previewTitle = (title) => html`<h3 class="display">${title}</h3>`;
