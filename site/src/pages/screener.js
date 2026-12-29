import { emptyFilter, ui } from "../app/state.js";
import { winShare } from "../data/head-to-head.js";
import { conferenceBySlug, conferences, medianOf, shortName } from "../data/league.js";
import { rankedTeams } from "../data/ranking.js";
import { find, findAll, scrollBehavior } from "../lib/dom.js";
import { formatMoney, formatPercent, plural } from "../lib/format.js";
import { html, render } from "../lib/html.js";
import { privateFirms } from "../ui/private-firms.js";
import { standingsTable } from "../ui/standings-table.js";

// The filters above the standings: the whole league, one conference, or ranges typed into search.
const ROWS_SHOWN = 20;

// ---- What can be filtered ----

const MEASURES = {
  yearGrowth: {
    name: "Growth, Past Year",
    value: (team) => team.stats.yearGrowth,
    format: (value) => formatPercent(value, 0),
  },
  quarterGrowth: {
    name: "Vs Last Quarter",
    value: (team) => team.stats.quarterGrowth,
    format: (value) => formatPercent(value, 0),
  },
  revenue: {
    name: "Revenue",
    value: (team) => team.stats.revenue,
    format: (value) => formatMoney(value, value % 1000 && value > 1000 ? 1 : 0),
  },
  winShare: {
    name: "Quarters Won",
    value: (team) => 100 * winShare(team),
    format: (value) => `${Math.round(value)}%`,
  },
};

// ---- Matching ----

const isWithin = (value, [low, high]) => (low === null || value >= low) && (high === null || value <= high);

export const matchesFilter = (team, { ranges, conferences: slugs } = ui.filter) =>
  (!slugs.length || slugs.includes(team.conference)) &&
  Object.entries(ranges).every(([measure, range]) => isWithin(MEASURES[measure].value(team), range));

const matching = (filter) => rankedTeams.filter((team) => matchesFilter(team, filter));

// ---- Drawing ----

const chip = (conference) =>
  html`<button data-standings-conference="${conference.slug}">${shortName(conference)}</button>`;

export const filterBar = () =>
  html`<section class="filters" id="screener" aria-label="Filter Standings">
    <div class="filter-choices" role="group" aria-label="Conference">
      <button data-standings-conference="">All</button>${conferences.map(chip)}
    </div>
    <div class="filter-bar">
      <p class="tags" id="filter-summary" role="status"></p>
      <span id="filter-links"></span>
    </div>
  </section>`;

/** The one conference being shown, if it is just one. */
const openConference = () => {
  const { conferences: slugs } = ui.filter;
  return slugs.length === 1 ? conferenceBySlug(slugs[0]) : undefined;
};

export const filteredTable = () => {
  const found = matching(ui.filter);
  const conference = openConference();
  const unranked = conference ? privateFirms(conference) : "";
  if (found.length) {
    const limit = ui.showAllRows ? Infinity : ROWS_SHOWN;
    return html`${standingsTable(found, { limit, isConference: !!conference })}${unranked}`;
  }
  if (unranked) return unranked;
  return html`<div class="blank">
    <h2 class="display">No Matches</h2>
    <button class="button" data-standings-conference="">Clear Filters</button>
  </div>`;
};

const describeRange = ([measure, [low, high]]) => {
  const { name, format } = MEASURES[measure];
  if (low === null) return `${name}: Up to ${format(high)}`;
  if (high === null) return `${name}: ${format(low)} or more`;
  return `${name}: ${format(low)} to ${format(high)}`;
};

const summary = () => {
  const found = matching(ui.filter);
  const median = medianOf(found.map((team) => team.stats.yearGrowth));
  return [
    plural(found.length || openConference()?.teams.length || 0, "Team"),
    ...(found.length ? [`Median Growth ${formatPercent(median)}`] : ["Not Ranked"]),
    ...Object.entries(ui.filter.ranges).map(describeRange),
  ];
};

const filterLinks = () => {
  const conference = openConference();
  if (Object.keys(ui.filter.ranges).length) {
    return html`<button class="text-button" data-standings-conference="">Clear Filters</button>`;
  }
  return conference ? html`<a href="#${conference.slug}">${conference.name} Overview</a>` : "";
};

/** Brings the buttons, counts and summary in line with the filter. */
export const renderFilter = () => {
  const { conferences: slugs } = ui.filter;
  for (const button of findAll(".filter-choices button")) {
    const { standingsConference: slug } = button.dataset;
    button.setAttribute("aria-pressed", slug ? slugs.includes(slug) : !slugs.length);
  }
  render(
    find("#filter-summary"),
    summary().map((text) => html`<span>${text}</span>`),
  );
  render(find("#filter-links"), filterLinks());
};

// ---- Changing the filter ----

const showConference = ({ dataset: { standingsConference: slug } }) => {
  ui.filter = slug ? { ranges: {}, conferences: [slug] } : emptyFilter();
  ui.showAllRows = false;
  renderFilter();
  render(find("#screener-results"), filteredTable());
  const chosen = find(`.filter-choices [data-standings-conference="${slug}"]`);
  chosen.focus({ preventScroll: true });
  chosen.scrollIntoView({ behavior: scrollBehavior(), block: "nearest", inline: "center" });
};

const showAllRows = () => {
  ui.showAllRows = true;
  render(find("#screener-results"), filteredTable());
  findAll("#screener-results tbody tr a")[ROWS_SHOWN]?.focus({ preventScroll: true });
};

export const screenerClicks = {
  "[data-standings-conference]": showConference,
  "[data-show-all]": showAllRows,
};
