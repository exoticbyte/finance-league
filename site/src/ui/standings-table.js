import { ui } from "../app/state.js";
import { signedStreak } from "../data/head-to-head.js";
import { conferenceBySlug, shortName } from "../data/league.js";
import { formatMoney, formatPercent, formatPoints, toneClass } from "../lib/format.js";
import { html } from "../lib/html.js";
import { adjustmentTag, followButton, formDots, lateMark } from "./controls.js";
import { crest, sparkline } from "./crest.js";

// The league table, sortable by any column.
// Phones show the rank, team, margin and star. The rest is hidden there, and the two
// figures people look for first move under the team's name.
const COLUMNS = [
  { key: "team", name: "Team", className: "team-column", valueOf: (team) => team.name.toLowerCase() },
  { key: "revenue", name: "Revenue", className: "wide-only", valueOf: (team) => team.stats.revenue },
  { key: "margin", name: "Vs Conference", className: "margin-column", valueOf: (team) => -team.rank },
  { key: "yearGrowth", name: "Growth", className: "wide-only", valueOf: (team) => team.stats.yearGrowth },
  {
    key: "quarterGrowth",
    name: "Vs Last Quarter",
    className: "wide-only",
    valueOf: (team) => team.stats.quarterGrowth,
  },
  {
    key: "leagueRank",
    name: "League Rank",
    className: "wide-only",
    valueOf: (team) => -team.rank,
  },
  { key: "streak", name: "Streak", className: "wide-only", valueOf: signedStreak },
  { key: "form", name: "Last Five", className: "wide-only" },
  { key: "trend", name: "Trend", className: "wide-only" },
];

const DEFAULT_COLUMN = "margin";

const sortTeams = (teams) => {
  const [key, direction] = ui.sortOrder;
  const columnFor = (wanted) => COLUMNS.find((column) => column.key === wanted);
  const { valueOf } = columnFor(key) || columnFor(DEFAULT_COLUMN);
  return teams.toSorted((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    return x === y ? 0 : (x > y ? 1 : -1) * direction;
  });
};

const heading = ({ key, name, className, valueOf }) => {
  if (!valueOf) return html`<th class="${className}">${name}</th>`;
  const [sortedBy, direction] = ui.sortOrder;
  const order = sortedBy !== key ? "none" : direction < 0 ? "descending" : "ascending";
  return html`<th class="${className}" aria-sort="${order}">
    <button data-sort="${key}">${name}</button>
  </th>`;
};

const row = (team, isConference) => {
  const { revenue, yearGrowth, quarterGrowth, margin, countedGrowth, streak } = team.stats;
  return html`<tr data-go="${team.slug}">
    <td class="rank-column">${isConference ? team.conferenceRank : team.rank}</td>
    <td class="team-column">
      <a href="#${team.slug}"
        >${crest(team)}<span
          ><b>${team.name}</b
          ><small
            >${team.code}${isConference ? "" : html`<span class="conference-name">${shortName(conferenceBySlug(team.conference))}</span>`}<span
              class="phone-figure"
              >${formatMoney(revenue)}</span
            ><span class="phone-figure">${formatPercent(yearGrowth)}</span>${adjustmentTag(team)}</small
          ></span
        ></a
      >
    </td>
    <td class="wide-only strong">${formatMoney(revenue)}${lateMark(team)}</td>
    <td class="margin-column ${toneClass(margin)}">
      ${countedGrowth === null ? "Level" : formatPoints(margin)}
    </td>
    <td class="wide-only ${toneClass(yearGrowth)}">${formatPercent(yearGrowth)}</td>
    <td class="wide-only ${toneClass(quarterGrowth)}">${formatPercent(quarterGrowth)}</td>
    ${isConference ? html`<td class="wide-only">#${team.rank}</td>` : ""}
    <td class="wide-only strong ${streak[0] === "W" ? "up" : "down"}">${streak}</td>
    <td class="wide-only">${formDots(team)}</td>
    <td class="wide-only">${sparkline(team, 84, 28)}</td>
    <td class="star-column">${followButton(team)}</td>
  </tr>`;
};

/** isConference: the rows are one conference, so they carry its places and the league's beside them. */
export const standingsTable = (teams, { limit = Infinity, isConference = false } = {}) =>
  html`<div class="scroll-sideways">
      <table class="data-table standings-table">
        <thead>
          <tr>
            <th class="rank-column">
              <span class="visually-hidden">Rank</span><span aria-hidden="true">#</span>
            </th>
            ${COLUMNS.filter(({ key }) => isConference || key !== "leagueRank").map(heading)}
            <th class="star-column"><span class="visually-hidden">Follow</span></th>
          </tr>
        </thead>
        <tbody>
          ${sortTeams(teams)
            .slice(0, limit)
            .map((team) => row(team, isConference))}
        </tbody>
      </table>
    </div>
    ${teams.length > limit ? html`<button class="button load-more" data-show-all>Show All ${teams.length}</button>` : ""}`;
