import { ui } from "../app/state.js";
import { headToHeadWins, signedStreak, winShare } from "../data/head-to-head.js";
import { conferences, FAMOUS_RIVALRIES, teamBySlug } from "../data/league.js";
import { firstSharedQuarter, rankedTeams } from "../data/ranking.js";
import { teamColors } from "../lib/color.js";
import { find } from "../lib/dom.js";
import { formatMoney, formatPercent, formatQuarter } from "../lib/format.js";
import { html } from "../lib/html.js";
import { redrawOnResize } from "../lib/resize.js";
import { drawIndexChart } from "../ui/charts/index-chart.js";
import { bannerArt, crest } from "../ui/crest.js";
import { CHEVRON_ICON } from "../ui/icons.js";
import { leagueTabs } from "../ui/league-tabs.js";
import { openPicker, pickerClicks, setMatchup } from "./compare-picker.js";
import { canCall } from "./team/actions.js";

// Head to Head: two teams, six categories.
// value: what's compared, higher is better. size: how long its bar is.
const CATEGORIES = [
  {
    name: "Quarterly Revenue",
    value: (team) => team.stats.revenue,
    format: (value) => formatMoney(value),
  },
  {
    name: "Annual Growth",
    value: (team) => team.stats.yearGrowth,
    format: (value) => formatPercent(value),
  },
  {
    name: "Quarterly Growth",
    value: (team) => team.stats.quarterGrowth,
    format: (value) => formatPercent(value),
  },
  { name: "Streak", value: signedStreak, format: (value) => (value > 0 ? "W" : "L") + Math.abs(value) },
  { name: "Win Rate", value: (team) => 100 * winShare(team), format: (value) => `${value.toFixed(0)}%` },
  {
    name: "League Rank",
    value: (team) => -team.rank,
    format: (value) => `#${-value}`,
    size: (value) => rankedTeams.length + 1 + value,
    isNeverRed: true,
  },
];

/** Replaces anything that can't be compared: an unknown team, a private firm, the same team twice. */
const usableMatchup = () => {
  const [first = rankedTeams[0], second = rankedTeams[1]] = ui.matchup.map((slug) => {
    const team = teamBySlug(slug);
    return team?.stats ? team : undefined;
  });
  return first === second ? [first, rankedTeams.find((team) => team !== first)] : [first, second];
};

const sideBanner = (team, index, wins) =>
  html`<div class="side" style="${teamColors(team)}">
    <div class="hero-art behind">${bannerArt(team, false, index ? 100 : 300)}</div>
    <div class="hero-art front">${bannerArt(team, false)}</div>
    <button class="team-picker" data-pick-side="${index}" id="p${index}" aria-haspopup="dialog">
      ${crest(team, "small")}<span class="visually-hidden">${team.name}, side ${index + 1}. </span
      ><span>Change<span class="team-word"> Team</span></span
      >${CHEVRON_ICON}</button
    ><span class="display side-name">${team.name}</span><span class="display score">${wins}</span
    ><small>${wins === 1 ? "Category Led" : "Categories Led"}</small>
  </div>`;

const categoryRow = (category, matchup) => {
  const { name, value, format, size = (amount) => Math.max(0, amount), isNeverRed } = category;
  const values = matchup.map(value);
  const longest = Math.max(...values.map(size)) || 1;
  const cell = (index) => {
    const mine = values[index];
    const isWinner = mine > values[1 - index];
    const isRed = mine < 0 && !isNeverRed;
    return html`<td class="${isWinner ? "winner-cell" : ""} ${isRed ? "down" : ""}">
      ${format(mine)}<i
        data-grow-to="${((100 * size(mine)) / longest).toFixed(1)}"
        style="${teamColors(matchup[index])}"
      ></i>
    </td>`;
  };
  return html`<tr>
    ${cell(0)}
    <th scope="row">${name}</th>
    ${cell(1)}
  </tr>`;
};

const rivalryCard = (slugs) => {
  const matchup = slugs.map(teamBySlug);
  const [first, second] = matchup;
  const gap = first.stats.yearGrowth - second.stats.yearGrowth;
  const side = (team) =>
    html`<span class="matchup-team" style="${teamColors(team)}"
      >${crest(team)}<b>${team.name}</b><em>${formatPercent(team.stats.yearGrowth)}</em></span
    >`;
  return html`<a class="matchup" href="#compare-${slugs.join("--")}"
    >${side(first)}<i aria-hidden="true">VS</i>${side(second)}<small
      ><b>${gap >= 0 ? first.name : second.name}</b> +${Math.abs(gap).toFixed(1)} pts</small
    ></a
  >`;
};

const buttonRow = (matchup) =>
  html`<div class="compare-actions">
    <button class="button" data-swap>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3" /></svg>Swap Sides</button
    ><button class="button" data-shuffle>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" /></svg
      >Random Matchup</button
    >${matchup.filter(canCall).map((team) => html`<button class="button" data-pick-earnings="${team.slug}">Pick ${team.name}</button>`)}
  </div>`;

export const comparePage = () => {
  const matchup = usableMatchup();
  const [first, second] = matchup;
  ui.matchup = matchup.map((team) => team.slug);
  const isCurrent = (slugs) => slugs.every((slug) => ui.matchup.includes(slug));
  return html`<div class="compare-tabs">${leagueTabs("compare")}</div>
    <div class="versus">
      ${sideBanner(first, 0, headToHeadWins(first, second))}<span class="versus-badge" aria-hidden="true"
        >VS</span
      >${sideBanner(second, 1, headToHeadWins(second, first))}
    </div>
    ${buttonRow(matchup)}
    <div class="page compare-page">
      <h1 class="visually-hidden">${first.name} against ${second.name}</h1>
      <table class="compare-table">
        <caption class="visually-hidden">
          Side by side
        </caption>
        <tbody>
          ${CATEGORIES.map((category) => categoryRow(category, matchup))}
        </tbody>
      </table>
      <section>
        <div class="section-header">
          <h2 class="display">Growth Since ${formatQuarter(firstSharedQuarter(first, second))}</h2>
          <span>Indexed to 100</span>
        </div>
        <div id="race"></div>
      </section>
      <section>
        <div class="section-header"><h2 class="display">More Matchups</h2></div>
        <div class="matchup-grid">
          ${FAMOUS_RIVALRIES.filter((slugs) => !isCurrent(slugs))
            .slice(0, 4)
            .map(rivalryCard)}
        </div>
      </section>
    </div>`;
};

export const mountCompare = () => {
  redrawOnResize(drawIndexChart(find("#race")));
};

const randomMatchup = () => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const { ranked } = pick(conferences.filter((conference) => conference.ranked.length > 1));
  const first = pick(ranked);
  return [first.slug, pick(ranked.filter((team) => team !== first)).slug];
};

export const compareClicks = {
  ...pickerClicks,
  "[data-pick-side]": (button) => openPicker(Number(button.dataset.pickSide)),
  "[data-swap]": () => setMatchup(ui.matchup[1], ui.matchup[0], "[data-swap]"),
  "[data-shuffle]": () => setMatchup(...randomMatchup(), "[data-shuffle]"),
};
