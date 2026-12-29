import { conferencesIn, medianOf } from "../data/league.js";
import { formatPercent, plural, toneClass } from "../lib/format.js";
import { html } from "../lib/html.js";
import { FLAG_ICON } from "./icons.js";

/** A division's name, size and typical growth. headingLevel is 2 or 3, to fit the page's outline. */
export const divisionHeader = (division, headingLevel) => {
  const conferences = conferencesIn(division);
  const count = conferences.reduce((sum, conference) => sum + conference.teams.length, 0);
  const growths = conferences
    .flatMap((conference) => conference.ranked)
    .map((team) => team.stats.countedGrowth)
    .filter((growth) => growth !== null);
  const typical = medianOf(growths);
  const name =
    headingLevel === 2
      ? html`<h2 class="display">${division}</h2>`
      : html`<h3 class="display">${division}</h3>`;
  return html`<header class="division-header">
    ${FLAG_ICON}${name}
    <p>
      ${plural(count, "team")}<span
        >Median Growth <b class="${toneClass(typical)}">${formatPercent(typical)}</b></span
      >
    </p>
  </header>`;
};
