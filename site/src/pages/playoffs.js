import { conferenceBySlug } from "../data/league.js";
import { bracketFor, CATEGORIES, recentSeasons, ROUND_NAMES } from "../data/playoffs.js";
import { currentSeason } from "../data/ranking.js";
import { teamColors } from "../lib/color.js";
import { find, findAll, scrollBehavior } from "../lib/dom.js";
import { formatPoints, ordinal, toneClass } from "../lib/format.js";
import { html, listOr, render } from "../lib/html.js";
import { segmentedControl } from "../ui/controls.js";
import { crest } from "../ui/crest.js";
import { leagueTabs } from "../ui/league-tabs.js";

// The playoff bracket, one season at a time.
const FINAL = 3; // counting rounds from zero
const UPSETS_SHOWN = 5;

let openSeason = "";
let openGame = `${FINAL}-0`; // "round-game"
let openRound = 0; // phones show one round at a time

// ---- The bracket ----

const bracketTeam = ({ team, seed }, points, isWinner, usesFullName) =>
  html`<span class="bracket-team ${isWinner ? "winner" : ""}"
    ><i>${seed}</i>${crest(team, "small")}<b
      >${usesFullName ? html`<span class="full">${team.name}</span><span class="brief">${team.code}</span>` : team.code}</b
    ><em>${points}</em></span
  >`;

const gameButton = (game, round, index) => {
  const id = `${round}-${index}`;
  const usesFullName = round === 0 || round === FINAL; // the inner rounds have less room
  const { a, b, pointsA, pointsB, winner } = game;
  return html`<button class="bracket-game" data-bracket-game="${id}" aria-pressed="${openGame === id}">
    ${bracketTeam(a, pointsA, winner === a, usesFullName)}${bracketTeam(b, pointsB, winner === b, usesFullName)}
  </button>`;
};

/** Half a round: the left side of the bracket or the right. */
const roundColumn = (games, round, side) => {
  const half = games.length / 2;
  const first = side === "left" ? 0 : half;
  return html`<div class="bracket-round round${round} ${side} ${round === openRound ? "on" : ""}">
    ${games.slice(first, first + half).map((game, index) => gameButton(game, round, first + index))}
  </div>`;
};

const bracketGrid = ({ rounds, champion }) => {
  const sides = (side) => rounds.slice(0, FINAL).map((games, round) => roundColumn(games, round, side));
  const names = ROUND_NAMES.slice(0, FINAL);
  return html`<div class="bracket">
    <div class="round-names" aria-hidden="true">
      ${[...names, ROUND_NAMES[FINAL], ...names.toReversed()].map((name) => html`<span>${name}</span>`)}
    </div>
    ${sides("left")}
    <div class="bracket-round round3 ${openRound === FINAL ? "on" : ""}">
      <a class="champion" href="#${champion.team.slug}" style="${teamColors(champion.team)}"
        >${crest(champion.team, "xl")}<b class="display">${champion.team.name}</b
        ><small>${openSeason} Champion</small></a
      >${gameButton(rounds[FINAL][0], FINAL, 0)}
    </div>
    ${sides("right").toReversed()}
  </div>`;
};

// ---- Beside the bracket ----

const gameDetail = ({ rounds }) => {
  const [round, index] = openGame.split("-").map(Number);
  const game = rounds[round][index];
  const { a, b, categories, pointsA, pointsB, winner } = game;
  const side = (entry) =>
    html`<a class="game-team ${winner === entry ? "winner" : ""}" href="#${entry.team.slug}"
      >${crest(entry.team)}<span><b>${entry.team.name}</b><small>${ordinal(entry.seed)} Seed</small></span></a
    >`;
  const row = ([field, name], position) =>
    html`<p class="game-category">
      <b class="${categories[position] > 0 ? "winner" : ""}">${formatPoints(a[field])}</b><span>${name}</span
      ><b class="${categories[position] < 0 ? "winner" : ""}">${formatPoints(b[field])}</b>
    </p>`;
  return html`<h2 class="heading">${ROUND_NAMES[round]}<span>${pointsA}–${pointsB}</span></h2>
    <div class="game-sides">${side(a)}${side(b)}</div>
    ${CATEGORIES.map(row)}<a class="button" href="#compare-${a.team.slug}--${b.team.slug}">Head to Head</a>`;
};

const teamLine = (team, note, value, tone = "") =>
  html`<li>
    ${crest(team, "small")}<a href="#${team.slug}"><b>${team.name}</b><small>${note}</small></a
    ><em class="${tone}">${value}</em>
  </li>`;

const sideList = (title, rows, count = "") =>
  html`<section>
    <h2 class="heading">${title}${count === "" ? "" : html`<span>${count}</span>`}</h2>
    <ul class="bubble-list">
      ${listOr(rows, html`<li class="note">None</li>`)}
    </ul>
  </section>`;

const upsetRow = ({ winner, loser }) =>
  teamLine(winner.team, `Def. ${loser.team.name}`, `${winner.seed} over ${loser.seed}`);

const firstOutRow = ({ team, margin }) =>
  teamLine(team, conferenceBySlug(team.conference).name, formatPoints(margin), toneClass(margin));

const championRows = () =>
  recentSeasons()
    .toReversed()
    .map((season) => ({ season, champion: bracketFor(season)?.champion }))
    .filter(({ champion }) => champion)
    .map(({ season, champion }) => teamLine(champion.team, `${ordinal(champion.seed)} Seed`, season));

const bracketView = () => {
  const bracket = bracketFor(openSeason);
  if (!bracket) return html`<p class="note">Not enough reports yet.</p>`;
  const { upsets, firstOut } = bracket;
  return html`<div class="round-picker">
      ${segmentedControl(
        "bracket-round",
        openRound,
        ROUND_NAMES.map((name, round) => [round, name]),
        "Round",
      )}
    </div>
    ${bracketGrid(bracket)}
    <div class="bracket-details">
      <section class="game-detail" id="game-detail" aria-live="polite">${gameDetail(bracket)}</section>
      ${sideList("Upsets", upsets.slice(0, UPSETS_SHOWN).map(upsetRow), upsets.length)}
      ${sideList("First Four Out", firstOut.map(firstOutRow))} ${sideList("Champions", championRows())}
    </div>`;
};

export const playoffsPage = () => {
  const seasons = recentSeasons();
  if (!seasons.includes(openSeason)) openSeason = currentSeason;
  return html`<div class="page playoffs-page">
    ${leagueTabs("playoffs")}
    <div class="page-header row">
      <div>
        <h1 class="display">Playoffs</h1>
        <p class="tags">
          <span>Top 16 Teams</span><span>Best of Three</span><span>Growth Vs Conference Median</span>
        </p>
      </div>
      ${segmentedControl(
        "bracket-season",
        openSeason,
        seasons.map((season) => [season, season]),
        "Season",
      )}
    </div>
    <div id="bracket">${bracketView()}</div>
  </div>`;
};

// ---- Clicks ----

const showGame = (button) => {
  openGame = button.dataset.bracketGame;
  for (const game of findAll("[data-bracket-game]")) game.setAttribute("aria-pressed", game === button);
  render(find("#game-detail"), gameDetail(bracketFor(openSeason)));
  if (innerWidth < 900) find("#game-detail").scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
};

const showSeason = (button) => {
  openSeason = button.dataset.bracketSeason;
  openGame = `${FINAL}-0`;
  for (const season of findAll("[data-bracket-season]")) {
    season.setAttribute("aria-pressed", season === button);
  }
  render(find("#bracket"), bracketView());
};

const showRound = (button) => {
  openRound = Number(button.dataset.bracketRound);
  render(find("#bracket"), bracketView());
  find(`[data-bracket-round="${openRound}"]`).focus({ preventScroll: true });
};

export const playoffsClicks = {
  "[data-bracket-game]": showGame,
  "[data-bracket-season]": showSeason,
  "[data-bracket-round]": showRound,
};
