import { formatMoney } from "../lib/format.js";
import { html } from "../lib/html.js";
import { crest } from "./crest.js";

const tile = (team) =>
  html`<a class="tile" href="#${team.slug}"
    >${crest(team)}<span
      ><b>${team.name}</b
      ><small
        >${team.annualRevenue ? `${formatMoney(team.annualRevenue.revenue, 1)} Annual Revenue` : "Private"}</small
      ></span
    ></a
  >`;

/** Firms that don't publish quarterly revenue, so they can't be ranked. */
export const privateFirms = ({ teams }) => {
  const firms = teams.filter((team) => !team.stats);
  if (!firms.length) return "";
  return html`<section class="roster">
    <h2 class="heading">Private Firms<span>${firms.length}</span></h2>
    <div class="tiles">${firms.map(tile)}</div>
  </section>`;
};
