import { ui } from "../../app/state.js";
import { conferenceBySlug, divisionColor, teamBySlug } from "../../data/league.js";
import {
  canLockIn,
  HOUSE_CLUBS,
  isDraftFull,
  lockIn,
  refreshFive,
  scoreFive,
  seasonPoints,
  spotPool,
} from "../../games/five.js";
import { clubName, saveProfile } from "../../games/profile.js";
import { FIVE_SPOTS, PLACE_PAYOUTS } from "../../games/rules.js";
import { session } from "../../games/state.js";
import { teamColors } from "../../lib/color.js";
import { todayEastern } from "../../lib/dates.js";
import { find } from "../../lib/dom.js";
import {
  formatCount,
  formatDate,
  formatPercent,
  ordinal,
  plural,
  signedCount,
  toneClass,
} from "../../lib/format.js";
import { html, render } from "../../lib/html.js";
import { page } from "../../lib/page.js";
import { isDayClosed } from "../../market/hours.js";
import { quotedTeams, quoteFor } from "../../market/quotes.js";
import { market } from "../../market/state.js";
import { clubIdentity } from "../../ui/club-crest.js";
import { fitStake, stakePicker } from "../../ui/coins.js";
import { crest } from "../../ui/crest.js";
import { conferenceIcon } from "../../ui/icons.js";
import { closingPricesNotice, priceChange, pricesNeeded } from "../../ui/prices.js";

// Fantasy Five: the court, the draft and the table.
const hasStarted = (score) => !!score && (score.days > 0 || score.live);

// ---- Tables of clubs ----

const clubTable = (rows, { value = () => "", note = (_, club) => club.note, className = "club-table" }) =>
  html`<ol class="${className}">
    ${rows.map((row, index) => {
      const club = clubIdentity(row.id);
      return html`<li ${row.id === "me" ? html`class="own-club"` : ""}>
        <span class="display">${index + 1}</span>${club.crest}<span class="club-column"
          ><b>${club.name}</b><small>${note(row, club)}</small></span
        >${value(row, index)}
      </li>`;
    })}
  </ol>`;

export const weekProgress = (week, score) => {
  if (hasStarted(score)) return `Day ${Math.min(5, score.days + (score.live ? 1 : 0))} of 5`;
  const startsToday = week.base === todayEastern() && !isDayClosed(week.base);
  return `Starts from ${startsToday ? "today’s close" : "last close"}`;
};

export const weekTable = (score) => {
  if (!score?.full) {
    const text = market.closingPricesError ? "Closing prices didn’t load" : "Loading prices";
    return html`<p class="note">${text}</p>`;
  }
  const payout = (index) => (PLACE_PAYOUTS[index] ? `${PLACE_PAYOUTS[index]}x` : "");
  return clubTable(score.table, {
    value: ({ v: move }, index) =>
      html`<b class="score-column ${toneClass(move)}">${formatPercent(move, 2)}</b><em>${payout(index)}</em>`,
  });
};

const seasonTable = () => {
  const played = session.profile.fives.filter((week) => week.tb).length;
  if (!played) return "";
  return html`<h2 class="heading later">Season Standings<span>${plural(played, "week")}</span></h2>
    ${clubTable(seasonPoints(), {
      value: (row) => html`<b class="score-column">${row.p}</b><em>pts</em>`,
      note: (row) => `${plural(row.w, "win")}, ${formatPercent(row.v / Math.max(1, row.n), 2)} a week`,
    })}`;
};

const pastWeek = (week) =>
  html`<li>
    <span
      ><b>${week.n ? `Finished ${ordinal(week.n)}` : formatDate(week.d)}</b
      ><small
        >${week.n ? `${formatDate(week.d)}. ` : ""}You ${formatPercent(week.you, 2)}, S&amp;P 500
        ${formatPercent(week.spy, 2)}</small
      ></span
    ><span class="call-amount"
      ><b class="${week.x ? "up" : "down"}">${signedCount(Math.round(week.stake * (week.x - 1)))}</b></span
    >
  </li>`;

const pastWeeks = () => {
  const weeks = session.profile.fives;
  if (!weeks.length) return "";
  const paid = weeks.filter((week) => week.x).length;
  return html`<h2 class="heading later">Contest History<span>${paid} paid</span></h2>
    <ul class="call-list past">
      ${weeks.slice(0, 12).map(pastWeek)}
    </ul>`;
};

// ---- The court ----

const spotResult = (spot, team, score) => {
  if (session.profile.five) {
    const move = score?.each[spot];
    return html`<span class="change ${toneClass(move)}">${formatPercent(move)}</span>`;
  }
  if (team && quoteFor(team)) return priceChange(team);
  return html`<small>${team?.ticker}</small>`;
};

const captainMark = (spot, isCaptain) => {
  if (session.profile.five) return isCaptain ? html`<span class="spot-captain on">Captain</span>` : "";
  return html`<button
    class="spot-captain ${isCaptain ? "on" : ""}"
    data-captain="${spot}"
    aria-pressed="${isCaptain}"
  >
    Captain
  </button>`;
};

const EMPTY_SPOT = html`<span class="spot-empty"
  ><svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" /></svg
></span>`;

const spotCard = ([spot, name], index, score) => {
  const { five, draft, cap } = session.profile;
  const team = teamBySlug((five ? five.p : draft)[spot]);
  const isCaptain = (five ? five.cap : cap) === spot;
  const content = html`<span class="spot-name">${name}</span
    >${team ? crest(team, "large") : EMPTY_SPOT}<b>${team ? team.name : "Select"}</b>${spotResult(spot, team, score)}`;
  return html`<li class="spot spot${index}" ${team ? html`style="${teamColors(team)}"` : ""}>
    ${
      five
        ? html`<span class="spot-button">${content}</span>`
        : html`<button class="spot-button" data-open-spot="${spot}">${content}</button>`
    }${team ? captainMark(spot, isCaptain) : ""}
  </li>`;
};

const scoreboard = (week, score) =>
  html`<div class="week-score">
    <div>
      <small>${clubName()}</small
      ><b class="display ${score ? toneClass(score.you) : ""}"
        >${score ? formatPercent(score.you, 2) : "–"}</b
      >
    </div>
    <span>${weekProgress(week, score)}</span>
    <div>
      <small>Place</small
      ><b class="display">${score?.full && hasStarted(score) ? ordinal(score.place) : "–"}</b>
    </div>
  </div>`;

const RULES = [
  ["Scoring", "Average Return"],
  ["Length", "5 Trading Days"],
  ["Captain", "2x Return"],
  ["Payout", PLACE_PAYOUTS.map((payout, index) => `${ordinal(index + 1)} ${payout}x`).join(", ")],
];

const draftProgress = () => {
  if (isDraftFull() && !session.profile.cap) return "Select a Captain";
  return `${FIVE_SPOTS.filter(([spot]) => teamBySlug(session.profile.draft[spot])).length} of 5 Selected`;
};

const draftControls = () =>
  html`<div class="lock-in">
      <p>${draftProgress()}</p>
      <div class="stake"><span>Entry</span>${stakePicker()}</div>
      <button class="button primary" data-lock-in ${canLockIn() ? "" : "disabled"}>Submit Lineup</button>
    </div>
    <h2 class="heading later">Opponents</h2>
    ${clubTable([{ id: "spy" }, ...HOUSE_CLUBS], { className: "club-table field-table" })}`;

const thisWeek = (week, score) =>
  html`<h2 class="heading">This Week<span>${formatCount(week.stake)} entry</span></h2>
    ${weekTable(score)}`;

export const fantasyFive = () => {
  fitStake();
  const { five } = session.profile;
  const score = five && scoreFive(five);
  const canDraft = market.connector || quotedTeams().length > 0;
  return html`${closingPricesNotice()}${five ? scoreboard(five, score) : ""}
    <dl class="how-five">
      ${RULES.map(
        ([name, rule]) =>
          html`<div>
            <dt>${name}</dt>
            <dd>${rule}</dd>
          </div>`,
      )}
    </dl>
    <ol class="court">
      ${FIVE_SPOTS.map((spot, index) => spotCard(spot, index, score))}
    </ol>
    ${five ? thisWeek(five, score) : canDraft ? draftControls() : pricesNeeded()}
    ${seasonTable()}${pastWeeks()}`;
};

// ---- Drafting ----

const dialog = find("#spot-picker");

const draftChoice = (team) => {
  const change = quoteFor(team)?.c ?? team.stats.yearGrowth;
  const isPicked = session.profile.draft[ui.openSpot] === team.slug;
  return html`<li>
    <button data-put-team="${team.slug}" ${isPicked ? html`aria-current="true"` : ""}>
      ${crest(team, "small")}<b>${team.name}</b><em class="${toneClass(change)}">${formatPercent(change)}</em>
    </button>
  </li>`;
};

const openDraft = (spot) => {
  ui.openSpot = spot;
  const [, name, conferences] = FIVE_SPOTS.find(([key]) => key === spot);
  const pool = spotPool(spot).sort((a, b) => a.name.localeCompare(b.name));
  find("#spot-title").textContent = `Select ${name}`;
  render(
    find("#spot-list"),
    conferences.map(conferenceBySlug).map((conference) => {
      const choices = pool.filter((team) => team.conference === conference.slug);
      if (!choices.length) return "";
      return html`<section style="${divisionColor(conference.division)}">
        <h3>${conferenceIcon(conference)}${conference.name}</h3>
        <ul>
          ${choices.map(draftChoice)}
        </ul>
      </section>`;
    }),
  );
  dialog.showModal();
  find("#spot-list [aria-current]")?.scrollIntoView({ block: "center" });
};

const draft = (slug) => {
  const { profile } = session;
  profile.draft = { ...profile.draft, [ui.openSpot]: slug };
  profile.cap ||= ui.openSpot; // the first pick leads until someone else is chosen
  saveProfile();
  dialog.close();
  page.redraw(`[data-open-spot="${ui.openSpot}"]`);
};

const chooseCaptain = (spot) => {
  session.profile.cap = spot;
  saveProfile();
  page.redraw(`[data-captain="${spot}"]`);
};

const startWeek = () => {
  if (!lockIn()) return;
  page.redraw();
  refreshFive(true);
};

export const fiveClicks = {
  "[data-open-spot]": (button) => openDraft(button.dataset.openSpot),
  "[data-put-team]": (button) => draft(button.dataset.putTeam),
  "[data-captain]": (button) => chooseCaptain(button.dataset.captain),
  "[data-lock-in]": startWeek,
};
