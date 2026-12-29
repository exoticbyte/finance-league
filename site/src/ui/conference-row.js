import { conferenceBySlug } from "../data/league.js";
import { teamColors } from "../lib/color.js";
import { formatMoney, formatPercent, toneClass } from "../lib/format.js";
import { html } from "../lib/html.js";
import { adjustmentTag, countedLabel } from "./controls.js";
import { crest } from "./crest.js";

const revenueOf = ({ stats, annualRevenue }) => {
  if (stats) return formatMoney(stats.revenue);
  return annualRevenue ? formatMoney(annualRevenue.revenue, 1) : "";
};

const growthCells = (team) => {
  const { stats, annualRevenue } = team;
  if (!stats) {
    const growth = annualRevenue?.growth;
    return html`<span class="growth-bar"></span
      ><span class="row-growth ${toneClass(growth)}"
        >${annualRevenue ? formatPercent(growth) : "Private"}</span
      >`;
  }
  const { ranked } = conferenceBySlug(team.conference);
  const longest = Math.max(1, ...ranked.map((other) => Math.abs(other.stats.countedGrowth ?? 0)));
  const width = ((100 * Math.abs(stats.countedGrowth ?? 0)) / longest).toFixed(1);
  const tone = toneClass(stats.countedGrowth);
  return html`<span class="growth-bar"><i class="${tone}" style="width:${width}%"></i></span
    ><span class="row-growth ${tone}">${countedLabel(team)}</span>`;
};

/** A team in its conference table. The team whose page this is gets marked. */
export const conferenceRow = (team, current) =>
  html`<li>
    <a href="#${team.slug}" ${team === current ? html`aria-current="true"` : ""} style="${teamColors(team)}"
      ><span class="place">${team.conferenceRank ?? ""}</span>${crest(team, "small")}<span class="row-name"
        >${team.name}${adjustmentTag(team)}</span
      ><span class="row-revenue">${revenueOf(team)}</span>${growthCells(team)}</a
    >
  </li>`;
