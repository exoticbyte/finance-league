import { ui } from "../app/state.js";
import {
  conferenceBySlug,
  conferencesIn,
  divisionColor,
  divisions,
  medianOf,
  teams,
} from "../data/league.js";
import { allFeed } from "../data/news.js";
import { leagueTypicalGrowth } from "../data/ranking.js";
import { saveFollowed } from "../games/profile.js";
import { session } from "../games/state.js";
import { find, findAll, scrollBehavior } from "../lib/dom.js";
import { formatPercent, plural, toneClass } from "../lib/format.js";
import { html, listOr } from "../lib/html.js";
import { page } from "../lib/page.js";
import { segmentedControl, statList } from "../ui/controls.js";
import { crest } from "../ui/crest.js";
import { divisionHeader } from "../ui/division-header.js";
import { feedRow } from "../ui/feed.js";
import { conferenceIcon } from "../ui/icons.js";
import { privateFirms } from "../ui/private-firms.js";
import { standingsTable } from "../ui/standings-table.js";

// Following: the visitor's own league, and the place to build it.
const CRESTS_SHOWN = 12;
const STORIES_SHOWN = 12;

const isFollowed = (team) => session.followed.has(team.slug);

// ---- The visitor's league ----

const summary = (followed, ranked) => {
  const cells = [[followed.length, `${followed.length === 1 ? "Team" : "Teams"} Followed`]];
  if (ranked.length) {
    const [best] = ranked;
    const growths = ranked.map((team) => team.stats.countedGrowth).filter((growth) => growth !== null);
    const typical = medianOf(growths);
    const { yearGrowth } = best.stats;
    cells.push(
      [formatPercent(typical), "Median Growth, Your Teams", toneClass(typical)],
      [formatPercent(leagueTypicalGrowth), "Median Growth, League"],
      [formatPercent(yearGrowth), `Top Team, ${best.name}`, toneClass(yearGrowth)],
    );
  }
  return statList(cells, "your-league-stats");
};

const pageHeader = (followed, ranked) => {
  if (!followed.length) {
    return html`<header class="your-league none">
      <div class="your-league-text">
        <div>
          <p class="eyebrow">0 Teams</p>
          <h1 class="display">Following</h1>
        </div>
      </div>
    </header>`;
  }
  const hidden = followed.length - CRESTS_SHOWN;
  return html`<header class="your-league">
    <div class="your-league-text">
      <div>
        <p class="eyebrow">Following</p>
        <h1 class="display">Your Teams</h1>
        <button class="button primary" data-open-draft>Edit Teams</button>
      </div>
      <div class="your-league-crests" aria-hidden="true">
        ${followed.slice(0, CRESTS_SHOWN).map((team) => crest(team))}${hidden > 0 ? html`<span class="more">+${hidden}</span>` : ""}
      </div>
    </div>
    ${summary(followed, ranked)}
  </header>`;
};

const theirNews = () => {
  const stories = allFeed()
    .filter((item) => isFollowed(item.team))
    .slice(0, STORIES_SHOWN);
  return html`<section class="roster">
    <h2 class="display">Latest News</h2>
    <ul class="feed">
      ${listOr(
        stories.map((item) => feedRow(item)),
        html`<li class="note">No news</li>`,
      )}
    </ul>
  </section>`;
};

// ---- Picking teams ----

const teamToggle = (team) =>
  html`<li>
    <button data-follow="${team.slug}" aria-pressed="${isFollowed(team)}">
      ${crest(team)}<span>${team.name}</span
      ><svg class="tick-box" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M4.5 10.5l3.5 3.5 7.5-8"
          fill="none"
          stroke="currentColor"
          stroke-width="2.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  </li>`;

const conferenceCard = (conference) => {
  const { slug, name, teams: members } = conference;
  const count = members.filter(isFollowed).length;
  const action = count === members.length ? "Remove All" : "Follow All";
  return html`<article class="draft-card">
    <header>
      <span class="conference-icon">${conferenceIcon(conference)}</span>
      <h4 class="display"><a href="#${slug}">${name}</a></h4>
      <button class="mini-button" data-follow-all="${slug}" aria-label="${action} ${name}">${action}</button>
    </header>
    <p class="draft-count">
      ${count ? `${count} of ${members.length} followed` : plural(members.length, "team")}
    </p>
    <ul>
      ${members.map(teamToggle)}
    </ul>
  </article>`;
};

const teamPicker = (isFirst) =>
  html`<section class="draft ${isFirst ? "" : "gap"}" id="draft">
    <h2 class="display section-title" tabindex="-1">All Teams</h2>
    <div class="division-tabs">
      ${segmentedControl(
        "division",
        ui.visibleDivision,
        divisions.map((division, index) => [index, division]),
        "Division",
      )}
    </div>
    ${divisions.map(
      (division, index) =>
        html`<div
          class="division-block ${index === ui.visibleDivision ? "on" : ""}"
          style="${divisionColor(division)}"
        >
          ${divisionHeader(division, 3)}
          <div class="draft-grid">${conferencesIn(division).map(conferenceCard)}</div>
        </div>`,
    )}
  </section>`;

export const followingPage = () => {
  const followed = teams.filter(isFollowed);
  const ranked = followed.filter((team) => team.stats).sort((a, b) => a.rank - b.rank);
  return html`${pageHeader(followed, ranked)}
    <div class="page">
      ${
        ranked.length
          ? html`<h2 class="display section-title">Standings</h2>
              ${standingsTable(ranked)}`
          : ""
      }
      ${privateFirms({ teams: followed })}${followed.length ? theirNews() : ""}
      ${teamPicker(!followed.length)}
    </div>`;
};

// ---- Clicks ----

const showDivision = (button) => {
  ui.visibleDivision = Number(button.dataset.division);
  for (const other of findAll("[data-division]")) other.setAttribute("aria-pressed", other === button);
  findAll(".division-block").forEach((block, index) =>
    block.classList.toggle("on", index === ui.visibleDivision),
  );
};

const followConference = (button) => {
  const { slug, teams: members } = conferenceBySlug(button.dataset.followAll);
  const hasAll = members.every(isFollowed);
  for (const team of members) {
    if (hasAll) session.followed.delete(team.slug);
    else session.followed.add(team.slug);
  }
  saveFollowed();
  page.redraw(`[data-follow-all="${slug}"]`);
};

export const followingClicks = {
  "[data-division]": showDivision,
  "[data-follow-all]": followConference,
  "[data-open-draft]": () => {
    find("#draft").scrollIntoView({ behavior: scrollBehavior() });
    find("#draft h2").focus({ preventScroll: true });
  },
};
