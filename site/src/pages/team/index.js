// A team's page: banner, key numbers and five tabs.
// ---- The News tab ----

import { ui } from "../../app/state.js";
import { conferenceBySlug, teamBySlug } from "../../data/league.js";
import { bestQuarter } from "../../data/legacy.js";
import { leagueItems, newsFor } from "../../data/news.js";
import { rankedTeams } from "../../data/ranking.js";
import { recordView } from "../../games/profile.js";
import { session } from "../../games/state.js";
import { KEEP_GOING } from "../../lib/clicks.js";
import { teamColors } from "../../lib/color.js";
import { find, findAll } from "../../lib/dom.js";
import {
  changeChip,
  formatDate,
  formatMoney,
  formatPercent,
  formatPoints,
  formatQuarter,
  ordinal,
  toneClass,
} from "../../lib/format.js";
import { html, render } from "../../lib/html.js";
import { clearCharts, redrawOnResize } from "../../lib/resize.js";
import { drawRevenueChart } from "../../ui/charts/revenue-chart.js";
import { countedLabel, statList } from "../../ui/controls.js";
import { bannerArt } from "../../ui/crest.js";
import { feedRow, moveRow, webCheckBox } from "../../ui/feed.js";
import { STAR_ICON } from "../../ui/icons.js";
import { teamPriceLine } from "../../ui/prices.js";
import { teamIdentity } from "../../ui/team-identity.js";
import { careersTab } from "./careers.js";
import { legacyTab } from "./legacy.js";
import { lineupTab } from "./lineup.js";
import { overviewTab } from "./overview.js";
import { mountStory, storyClicks } from "./story.js";
import { mainAction } from "./actions.js";

const newsTab = (team) => {
  const headlines = newsFor(team);
  const events = leagueItems.filter((item) => item.team === team && item.kind !== "result");
  const hasSetback = events.some((item) => item.kind === "setback");
  return html`<div class="with-side-column">
    <div>
      <h2 class="heading">Headlines</h2>
      ${
        headlines.length
          ? html`<ul class="feed">
              ${headlines.map((item) => feedRow(item))}
            </ul>`
          : html`<p class="note">No recent headlines</p>`
      }
      ${
        events.length
          ? html`<h2 class="heading">Leadership${hasSetback ? " and Company Events" : ""}</h2>
              <ul class="moves">
                ${events.map((item) => (item.role ? moveRow(item) : feedRow(item)))}
              </ul>`
          : ""
      }
    </div>
    ${webCheckBox(team)}
  </div>`;
};

const TABS = {
  over: ["Overview", overviewTab],
  about: ["History", legacyTab],
  office: ["Leadership", lineupTab],
  jobs: ["Careers", careersTab],
  news: ["News", newsTab],
};

const tabContent = (team) => {
  const [, view] = TABS[ui.teamTab];
  return view(team);
};

// ---- The banner ----

const placeLine = (team) => {
  const conference = conferenceBySlug(team.conference);
  const unlisted = team.conference === "accounting" ? "Partnership" : "Private";
  const { soldTo } = team;
  const parts = [
    ...(team.stats ? [`${ordinal(team.conferenceRank)} of ${conference.ranked.length}`] : []),
    team.ticker || unlisted,
    `Est. ${team.founded}`,
  ];
  return html`<p class="eyebrow divided">
    <a href="#${conference.slug}">${conference.name}</a>${parts.map((part) => html`<span>${part}</span>`)}
    ${soldTo ? html`<span class="sold-note">${soldTo.isDone ? "Part of" : "Joining"} ${soldTo.name}</span><span>Last Traded ${formatDate(soldTo.lastTraded)}</span>` : ""}
  </p>`;
};

const headlineRevenue = ({ stats, annualRevenue }) => {
  if (stats) {
    return html`<p class="headline-figure">
      <span class="display" data-count="${stats.revenue}">${formatMoney(stats.revenue)}</span
      >${changeChip(stats.yearGrowth)}<small
        >${formatQuarter(stats.quarterEnd)} Revenue, Year Over Year</small
      >
    </p>`;
  }
  if (!annualRevenue) return "";
  return html`<p class="headline-figure">
    <span class="display not-ranked">${formatMoney(annualRevenue.revenue, 1)} Annual Revenue</span>
  </p>`;
};

const banner = (team) =>
  html`<header class="hero ${team.palette.isLight ? "light" : ""}" style="${teamColors(team)}">
    <div class="hero-art">${bannerArt(team)}</div>
    <div class="hero-text">
      ${placeLine(team)}
      <h1 class="display hero-title">${team.name}</h1>
      ${headlineRevenue(team)}
      <p class="tagline">${team.tagline}</p>
      ${teamPriceLine(team)}
    </div>
  </header>`;

/** One row of numbers, each shown once. Profit appears only where we have it. */
const keyNumbers = (team) => {
  const { margin, countedGrowth, wins, streak, quarterGrowth } = team.stats;
  const games = team.quarters.length - 1;
  const best = bestQuarter(team);
  const { profit } = team.quarters.at(-1);
  const isWinning = streak[0] === "W";
  const cells = [
    [`#${team.rank}`, `League Rank, of ${rankedTeams.length}`],
    [
      countedGrowth === null ? countedLabel(team) : formatPoints(margin),
      `Vs ${conferenceBySlug(team.conference).name}`,
      toneClass(margin),
    ],
    [`${wins}–${games - wins}`, `Record, Last ${games} Quarters`],
    [streak, `${isWinning ? "Winning" : "Losing"} Streak`, isWinning ? "up" : "down"],
    [formatPercent(quarterGrowth), "Vs Last Quarter", toneClass(quarterGrowth)],
    [formatMoney(best.revenue), `Best Quarter, ${formatQuarter(best.end, true)}`],
  ];
  if (profit !== undefined) {
    cells.push([formatMoney(profit), profit < 0 ? "Loss" : "Profit", toneClass(profit)]);
  }
  return statList(cells, "stats");
};

const tabRow = (team) => {
  const isFollowed = session.followed.has(team.slug);
  const tab = ([key, [name]]) => {
    const isOpen = ui.teamTab === key;
    return html`<button
      role="tab"
      id="tab-${key}"
      aria-controls="tab-panel"
      data-tab="${key}"
      aria-selected="${isOpen}"
      tabindex="${isOpen ? 0 : -1}"
    >
      ${name}
    </button>`;
  };
  return html`<div class="tab-row">
    <div class="tabs" role="tablist" aria-label="${team.name}">${Object.entries(TABS).map(tab)}</div>
    <div class="team-actions">
      <button class="button" data-follow="${team.slug}" data-word aria-pressed="${isFollowed}">
        ${STAR_ICON}<span>${isFollowed ? "Following" : "Follow"}</span></button
      >${mainAction(team)}
    </div>
    <div class="bar-team" aria-hidden="true">${teamIdentity(team)}</div>
  </div>`;
};

export const teamPage = (team) =>
  html`${banner(team)}${team.stats ? keyNumbers(team) : ""}${tabRow(team)}
    <div class="tab-panel" id="tab-panel" role="tabpanel" aria-labelledby="tab-${ui.teamTab}">
      ${tabContent(team)}
    </div>`;

/** Runs after a team page, or one tab of it, has been drawn. */
export const mountTeam = () => {
  const team = teamBySlug(ui.openTeam);
  const chart = find("#chart");
  if (chart) redrawOnResize(drawRevenueChart(chart, team));
  mountStory();
  recordView(team);
};

// ---- Changing tabs ----

const renderTab = () => {
  find("#main").classList.remove("still");
  render(find("#tab-panel"), tabContent(teamBySlug(ui.openTeam)));
  find("#tab-panel").setAttribute("aria-labelledby", `tab-${ui.teamTab}`);
  for (const tab of findAll('[role="tab"]')) {
    const isOpen = tab.dataset.tab === ui.teamTab;
    tab.setAttribute("aria-selected", isOpen);
    tab.tabIndex = isOpen ? 0 : -1;
  }
  clearCharts();
  mountTeam();
};

// Changing tabs from deep in a page starts the new tab at its top.
const scrollToTab = () => {
  if (!document.body.classList.contains("bar-shown")) return;
  const headerHeight = innerWidth > 760 ? 160 : 108;
  scrollTo({ top: find("#tab-panel").getBoundingClientRect().top + scrollY - headerHeight });
};

const showTab = (tab) => {
  ui.teamTab = tab;
  renderTab();
  scrollToTab();
};

const selectQuarter = (element) => {
  const top = scrollY;
  const { quarterIndex: index } = element.dataset;
  const isButton = element.matches("button");
  ui.selectedQuarter = Number(index);
  renderTab();
  scrollTo({ top, behavior: "instant" });
  if (isButton) find(`.quarter-buttons [data-quarter-index="${index}"]`).focus({ preventScroll: true });
};

export const teamClicks = {
  ...storyClicks,
  '[role="tab"]': (button) => showTab(button.dataset.tab),
  "[data-tab]": (button) => {
    // A link inside the page, such as "View All"
    showTab(button.dataset.tab);
    find(`#tab-${ui.teamTab}`).focus();
    scrollTo({ top: Math.max(0, find(".tab-row").offsetTop - 100), behavior: "instant" });
  },
  "[data-open-tab]": (link) => {
    // A link from another page straight to one tab
    ui.teamTab = link.dataset.openTab;
    return KEEP_GOING;
  },
  "[data-quarter-index]": selectQuarter,
};

/** Arrow keys, Home and End move between tabs, as screen reader users expect. */
export const handleTabKeys = (event) => {
  const tab = event.target.closest?.('[role="tab"]');
  if (!tab) return;
  const tabs = findAll('[role="tab"]');
  const current = tabs.indexOf(tab);
  const next = {
    ArrowRight: (current + 1) % tabs.length,
    ArrowLeft: (current - 1 + tabs.length) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  ui.teamTab = tabs[next].dataset.tab;
  renderTab();
  tabs[next].focus();
};
