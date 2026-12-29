// Standings: the whole league, or one conference.
import { ui } from "../app/state.js";
import { conferences, conferencesIn, divisionColor, divisions, teams } from "../data/league.js";
import { scorecards } from "../data/scorecard.js";
import { KEEP_GOING } from "../lib/clicks.js";
import { find } from "../lib/dom.js";
import { formatMoney, formatPercent, toneClass } from "../lib/format.js";
import { html } from "../lib/html.js";
import { page } from "../lib/page.js";
import { redrawOnResize } from "../lib/resize.js";
import { pricesUnavailable, quotedTeams } from "../market/quotes.js";
import { market } from "../market/state.js";
import { drawGrowthMap } from "../ui/charts/growth-map.js";
import { currentMark, segmentedControl, statList } from "../ui/controls.js";
import { divisionHeader } from "../ui/division-header.js";
import { conferenceIcon, FLAG_ICON } from "../ui/icons.js";
import { leagueTabs } from "../ui/league-tabs.js";
import { pricesTable } from "../ui/prices.js";
import { privateFirms } from "../ui/private-firms.js";
import { standingsTable } from "../ui/standings-table.js";
import { scorecardTable } from "./scorecard.js";
import { filterBar, filteredTable, renderFilter } from "./screener.js";

// ---- All conferences ----

const boardNote = ({ ranked, teams: members }) => {
  if (!ranked.length) return "Private, Not Ranked";
  return ranked.length > 2 ? "Not Available" : `${ranked.length} of ${members.length} ranked`;
};

const boardRow = (conference, longest) => {
  const { slug, name, typicalGrowth: growth } = conference;
  const bar = html`<span class="growth-line"
    ><i
      data-grow-to="${((100 * Math.abs(growth)) / longest).toFixed(1)}"
      class="${growth < 0 ? "negative" : ""}"
    ></i
  ></span>`;
  return html`<li>
    <a href="#${slug}"
      ><span class="conference-icon">${conferenceIcon(conference)}</span
      ><span class="board-name"
        ><b>${name}</b>${growth === null ? html`<small>${boardNote(conference)}</small>` : bar}</span
      ><em class="${toneClass(growth)}">${growth === null ? "" : formatPercent(growth)}</em></a
    >
  </li>`;
};

const conferenceBoard = () => {
  const longest = Math.max(1, ...conferences.map(({ typicalGrowth }) => Math.abs(typicalGrowth ?? 0)));
  const byGrowth = (a, b) => (b.typicalGrowth ?? -Infinity) - (a.typicalGrowth ?? -Infinity);
  return html`<section class="board" aria-label="Conferences by median growth">
      ${divisions.map(
        (division) =>
          html`<div class="division-panel" style="${divisionColor(division)}">
            ${divisionHeader(division, 2)}
            <ol>
              ${conferencesIn(division)
                .sort(byGrowth)
                .map((conference) => boardRow(conference, longest))}
            </ol>
          </div>`,
      )}
    </section>
    ${privateFirms({ teams })}`;
};

// ---- One conference ----

const conferenceNumbers = ({ slug, teams: members, ranked, typicalGrowth }) => {
  const total = ranked.reduce((sum, team) => sum + team.stats.revenue, 0);
  const yearly = members.reduce((sum, team) => sum + (team.annualRevenue?.revenue || 0), 0);
  const cells = [[members.length, "Teams"]];
  if (typicalGrowth !== null) {
    cells.push([formatPercent(typicalGrowth), "Median Growth", toneClass(typicalGrowth)]);
    cells.push([formatMoney(total, total > 1e5 ? 0 : 1), "Combined Revenue"]);
  } else if (slug === "accounting") {
    cells.push([formatMoney(yearly, 0), "Combined Annual Revenue"]);
  }
  return statList(cells);
};

const conferenceHeader = (conference) => {
  const { name, division } = conference;
  return html`<header class="conference-header" style="${divisionColor(division)}">
    <div class="conference-header-row">
      <span class="large-icon">${conferenceIcon(conference)}</span>
      <div>
        <p class="eyebrow">${FLAG_ICON}${division}</p>
        <h1 class="display">${name}</h1>
      </div>
      ${conferenceNumbers(conference)}
    </div>
    <nav class="sibling-links" aria-label="${division}">
      ${conferencesIn(division).map(
        (other) =>
          html`<a href="#${other.slug}" ${currentMark(other === conference)}
            >${conferenceIcon(other)}<span>${other.name}</span></a
          >`,
      )}<a class="back" href="#standings">Full Standings</a>
    </nav>
  </header>`;
};

// ---- Views ----

const PRICE_VIEW = ["today", "Prices"];

const canShowPrices = () => !pricesUnavailable() && (!!market.connector || quotedTeams().length > 0);

const priceView = (conference) => {
  const members = conference ? conference.teams : teams;
  if (!members.some((team) => team.ticker)) return "";
  return html`<div id="today" data-conference="${conference?.slug || ""}">${pricesTable(conference)}</div>`;
};

const growthMapView = () =>
  html`<section class="growth-map">
    <p class="tags"><span>X-Axis: Growth</span><span>Size: Revenue</span></p>
    <div id="growth-map"></div>
  </section>`;

const leagueView = (view) => {
  if (view === "today") return priceView();
  if (view === "confs") return conferenceBoard();
  if (view === "map") return growthMapView();
  return html`${filterBar()}
    <div id="screener-results">${filteredTable()}</div>`;
};

const conferenceView = (conference, view) => {
  if (view === "score") return scorecardTable(conference);
  if (view === "today") return priceView(conference);
  const { ranked } = conference;
  return html`${ranked.length ? standingsTable(ranked, { isConference: true }) : ""}
  ${privateFirms(conference)}`;
};

const viewControl = (view, options) =>
  html`<div id="view-switch">${segmentedControl("standings-view", view, options, "View")}</div>`;

const conferencePage = (conference) => {
  const hasScorecard = !!scorecards[conference.slug];
  const savedView = hasScorecard && ui.conferenceView === "score" ? "score" : "season";
  const view = market.showPrices && canShowPrices() ? "today" : savedView;
  const options = [
    ...(hasScorecard ? [["score", "Scorecard"]] : []),
    ["season", "Revenue"],
    ...(canShowPrices() ? [PRICE_VIEW] : []),
  ];
  const hasChoice = conference.ranked.length > 0 && options.length > 1;
  return html`${conferenceHeader(conference)}
    <div class="page standings-page">
      ${hasChoice ? viewControl(view, options) : ""}${conferenceView(conference, view)}
    </div>`;
};

const leaguePage = () => {
  const view = market.showPrices && canShowPrices() ? "today" : ui.standingsView;
  const options = [
    ["teams", "Table"],
    ["confs", "Conference Growth"],
    ["map", "Growth Map"],
    ...(canShowPrices() ? [PRICE_VIEW] : []),
  ];
  return html`<div class="page standings-page">
    ${leagueTabs("standings")}
    <div class="page-header row">
      <h1 class="display">Standings</h1>
      ${viewControl(view, options)}
    </div>
    ${leagueView(view)}
  </div>`;
};

export const standingsPage = (conference) => (conference ? conferencePage(conference) : leaguePage());

export const mountStandings = () => {
  const map = find("#growth-map");
  if (map) redrawOnResize(drawGrowthMap(map));
  if (find("#screener")) renderFilter();
  if (market.jumpToPrices) {
    market.jumpToPrices = false;
    requestAnimationFrame(() => find("#view-switch")?.scrollIntoView({ behavior: "instant" }));
  }
};

// ---- Clicks ----

const showView = (button) => {
  const view = button.dataset.standingsView;
  market.showPrices = view === "today";
  if (["teams", "confs", "map"].includes(view)) ui.standingsView = view;
  if (["score", "season"].includes(view)) ui.conferenceView = view;
  page.redraw(`[data-standings-view="${view}"]`);
};

const sortBy = (button) => {
  const column = button.dataset.sort;
  const [current, direction] = ui.sortOrder;
  const firstDirection = column === "team" ? 1 : -1; // names start at A, numbers at the highest
  ui.sortOrder = [column, column === current ? -direction : firstDirection];
  page.redraw(`[data-sort="${column}"]`);
};

export const standingsClicks = {
  "[data-standings-view]": showView,
  "[data-sort]": sortBy,
  "[data-open-view]": (link) => {
    ui.standingsView = link.dataset.openView;
    market.showPrices = false;
    return KEEP_GOING;
  },
  "[data-open-prices]": () => {
    market.showPrices = true;
    market.jumpToPrices = true;
    return KEEP_GOING;
  },
};
