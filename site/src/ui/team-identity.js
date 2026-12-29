// A team in one line: crest, name and its latest number.

import { conferenceBySlug } from "../data/league.js";
import { formatMoney, formatPercent, toneClass } from "../lib/format.js";
import { html } from "../lib/html.js";
import { quoteFor } from "../market/quotes.js";
import { crest } from "./crest.js";
import { priceSpan } from "./prices.js";

const headlineNumber = (team) => {
  const quote = quoteFor(team);
  if (quote) {
    return html`${priceSpan(team)}
      <em class="${toneClass(quote.change)}">${formatPercent(quote.change, 2)}</em>`;
  }
  if (team.stats) {
    return html`${formatMoney(team.stats.revenue)}
      <em class="${toneClass(team.stats.yearGrowth)}">${formatPercent(team.stats.yearGrowth)}</em>`;
  }
  return conferenceBySlug(team.conference).name;
};

export const teamIdentity = (team) =>
  html`${crest(team, "small")}<span class="identity-text"
      ><b>${team.name}</b><small>${headlineNumber(team)}</small></span
    >`;
