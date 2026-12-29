import { ui } from "../app/state.js";
import {
  averageRank,
  formatMetric,
  hasAdjusted,
  METRIC_LABELS,
  metricCount,
  metricRank,
  metricValue,
  scorecards,
} from "../data/scorecard.js";
import { teamColors } from "../lib/color.js";
import { externalLink } from "../lib/dom.js";
import { ordinal } from "../lib/format.js";
import { html } from "../lib/html.js";
import { page } from "../lib/page.js";
import { segmentedControl } from "../ui/controls.js";
import { crest } from "../ui/crest.js";

// The scorecard: banks and insurers on the numbers their own industry uses.
const EQUAL = 1e-9; // averages this close are a tie

/** Teams with a value, best first. Ties share a place. */
const rankBy = (teams, valueOf, isLowBest) => {
  const rows = teams
    .map((team) => ({ team, value: valueOf(team) }))
    .filter(({ value }) => value !== null)
    .sort((a, b) => (isLowBest ? a.value - b.value : b.value - a.value));
  const isAhead = (other, row) =>
    isLowBest ? other.value < row.value - EQUAL : other.value > row.value + EQUAL;
  return rows.map((row) => ({ ...row, place: 1 + rows.filter((other) => isAhead(other, row)).length }));
};

const overallRow = ({ team, place }, scorecard) => {
  const placeIn = ({ key }) => {
    const rank = metricRank(scorecard, team.slug, key);
    return html`<i class="${rank === 1 ? "first" : ""}"
      ><small>${METRIC_LABELS[key][0]}</small>${rank ? ordinal(rank) : "–"}</i
    >`;
  };
  return html`<li>
    <a href="#${team.slug}" style="${teamColors(team)}"
      ><span class="display place">${place}</span>${crest(team)}<span class="scorecard-name"
        ><b>${team.name}</b></span
      ><span class="metric-bars"
        >${scorecard.columns.filter(({ better }) => better !== "none").map(placeIn)}</span
      ></a
    >
  </li>`;
};

const metricRows = (teams, scorecard, { key, better }) => {
  const rows = rankBy(teams, (team) => metricValue(scorecard, team.slug, key), better === "lower");
  const values = rows.map(({ value }) => value);
  const low = Math.min(0, ...values);
  const span = Math.max(...values) - low || 1;
  return rows.map(
    ({ team, value, place }) =>
      html`<li>
        <a href="#${team.slug}" style="${teamColors(team)}"
          ><span class="display place">${place}</span>${crest(team)}<span class="scorecard-name"
            ><b>${team.name}</b
            ><u><i style="width:${((100 * (value - low)) / span).toFixed(1)}%"></i></u></span
          ><strong class="display ${place === 1 && better !== "none" ? "up" : ""}"
            >${formatMetric(key, value)}</strong
          ></a
        >${externalLink(scorecard.teams[team.slug].source, "Filing")}
      </li>`,
  );
};

const measureButtons = (scorecard) => {
  const options = [["all", "Overall"], ...scorecard.columns.map(({ key }) => [key, METRIC_LABELS[key][0]])];
  return html`<div class="filter-choices" role="group" aria-label="Measure">
    ${options.map(
      ([key, name]) =>
        html`<button data-metric="${key}" aria-pressed="${key === ui.selectedMetric}">${name}</button>`,
    )}
  </div>`;
};

const describe = (scorecard, column) => {
  const measure = column
    ? [METRIC_LABELS[column.key][1], column.name, column.better === "lower" && "Lower Is Better"]
    : ["Average Rank"];
  return [scorecard.quarter, scorecard.note, ...measure].filter(Boolean);
};

export const scorecardTable = (conference) => {
  const scorecard = scorecards[conference.slug];
  const column = scorecard.columns.find(({ key }) => key === ui.selectedMetric);
  if (!column) ui.selectedMetric = "all";
  const teams = conference.teams.filter((team) => scorecard.teams[team.slug]);
  const rows = column
    ? metricRows(teams, scorecard, column)
    : rankBy(teams, (team) => averageRank(scorecard, team.slug), true).map((row) =>
        overallRow(row, scorecard),
      );
  return html`<div class="scorecard-controls">${measureButtons(scorecard)}</div>
    <div class="scorecard-options">
      ${
        hasAdjusted(scorecard)
          ? segmentedControl(
              "adjusted",
              ui.showAdjusted ? "1" : "0",
              [
                ["0", "Reported"],
                ["1", "Adjusted"],
              ],
              "Basis",
            )
          : ""
      }
      <p class="tags">${describe(scorecard, column).map((text) => html`<span>${text}</span>`)}</p>
    </div>
    <ol class="scorecard ${column ? "one" : ""}">
      ${rows}
    </ol>`;
};

/** One team's scorecard, for its Overview tab. */
export const scorecardStrip = (team) => {
  const scorecard = scorecards[team.conference];
  if (!scorecard?.teams[team.slug]) return "";
  const metric = ({ key, name }) => {
    const rank = metricRank(scorecard, team.slug, key);
    return html`<div>
      <dt>${METRIC_LABELS[key][0]}</dt>
      <dd class="display">${formatMetric(key, metricValue(scorecard, team.slug, key))}</dd>
      <dd class="metric-rank">${rank ? `${ordinal(rank)} of ${metricCount(scorecard, key)}` : ""}</dd>
      <dd class="metric-name">${name}</dd>
    </div>`;
  };
  return html`<section class="scorecard-strip">
    <h2 class="heading">Scorecard<span>${scorecard.quarter}</span></h2>
    <dl style="--columns:${scorecard.columns.length}">${scorecard.columns.map(metric)}</dl>
    <a class="more-link" href="#${team.conference}"
      >Compare All ${metricCount(scorecard, scorecard.columns[0].key)}</a
    >
  </section>`;
};

export const scorecardClicks = {
  "[data-metric]": (button) => {
    ui.selectedMetric = button.dataset.metric;
    page.redraw(`[data-metric="${ui.selectedMetric}"]`);
  },
  "[data-adjusted]": (button) => {
    ui.showAdjusted = button.dataset.adjusted === "1";
    page.redraw(`[data-adjusted="${button.dataset.adjusted}"]`);
  },
};
