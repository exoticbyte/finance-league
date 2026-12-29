import { teamBySlug } from "../../data/league.js";
import { nextQuarter } from "../../data/legacy.js";
import {
  countdownLabel,
  isReported,
  longDate,
  picksLocked,
  reportClock,
  reportSchedule,
  upcomingReports,
} from "../../data/schedule.js";
import { earningsOdds, pickFor } from "../../games/calls.js";
import { session } from "../../games/state.js";
import { externalLink } from "../../lib/dom.js";
import { formatCount, formatMoney, formatQuarter } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { fitStake, stakePicker } from "../../ui/coins.js";
import { emptyBox, statList } from "../../ui/controls.js";
import { crest } from "../../ui/crest.js";
import { thesisRow } from "./desk.js";

// Game Day: every confirmed report date, and an over-or-under pick on each one.
const pickButtons = (team) => {
  const odds = earningsOdds(team);
  const button = (direction, name, className) =>
    html`<button
      class="${className}"
      data-call="${team.slug}"
      data-kind="rev"
      data-direction="${direction}"
      ${session.profile.coins < session.stake ? "disabled" : ""}
    >
      ${name}<small>${odds[direction]}x</small>
    </button>`;
  return html`<span class="trade-buttons" role="group" aria-label="Pick ${team.name}"
    >${button("W", "Over", "go-long")}${button("L", "Under", "go-short")}</span
  >`;
};

const finalScore = (report, team) => {
  const index = team.quarters.findIndex(({ end }) => end > report.after);
  return html`<span class="report-figure"
    ><b class="${team.results[index] === "W" ? "up" : "down"}">${formatMoney(team.quarters[index].revenue)}</b
    ><small>Final</small></span
  >`;
};

const pickState = (report, team, pick) => {
  if (isReported(report)) return finalScore(report, team);
  const isLocked = picksLocked(team);
  if (pick) {
    return html`<span class="trade-state"
      ><b>${pick.dir === "W" ? "Over" : "Under"}, ${formatCount(pick.stake)}</b
      >${isLocked ? html`<small>Locked</small>` : html`<button class="text-button" data-cancel-call="${pick.id}">Cancel</button>`}</span
    >`;
  }
  return isLocked ? html`<span class="trade-state"><small>Locked</small></span>` : pickButtons(team);
};

const reportRow = (report) => {
  const team = teamBySlug(report.team);
  const pick = pickFor(report);
  const source = externalLink(report.source, "Investor Relations");
  return html`<li class="${pick ? "in" : ""}" data-report="${team.slug}">
    <time>${reportClock(report)}</time>${crest(team)}<span class="report-team"
      ><a href="#${team.slug}"><b>${team.name}</b></a
      ><small>${source}</small></span
    >
    <span class="report-figure"
      ><b>${formatMoney(report.line)}</b
      ><small>${isReported(report) ? "Prior Quarter" : "Prior Quarter"}</small></span
    ><span class="report-figure report-year-ago"
      ><b
        >${formatMoney(report.yearAgo)}
        ${report.yearAgoResult ? html`<i class="${report.yearAgoResult}">${report.yearAgoResult}</i>` : ""}</b
      ><small>${formatQuarter(report.yearAgoQuarter)}</small></span
    >
    ${pickState(report, team, pick)}${pick ? thesisRow(pick) : ""}
  </li>`;
};

const summary = () => {
  const [next] = upcomingReports();
  const picks = reportSchedule.map(pickFor).filter(Boolean);
  const settled = picks.filter((pick) => pick.done);
  const right = settled.filter((pick) => pick.ok).length;
  return statList(
    [
      [next ? countdownLabel(next.day) : "Final", "Next Report"],
      [reportSchedule.length, "Scheduled Reports"],
      [`${picks.length} of ${reportSchedule.length}`, "Picks Made"],
      [settled.length ? `${right}–${settled.length - right}` : "–", "Record"],
      [formatCount(session.profile.coins), "Coins"],
    ],
    "stats desk-numbers",
  );
};

export const gameDay = () => {
  if (!reportSchedule.length) return emptyBox("No scheduled reports");
  fitStake();
  const days = Map.groupBy(reportSchedule, (report) => report.day);
  return html`${summary()}
    <div class="desk-top">
      <p class="tags">
        <span>${nextQuarter(reportSchedule[0].after)} Earnings</span
        ><span>Over or Under Prior Quarter Revenue</span><span>Picks Close at Report Time</span>
      </p>
      <div class="stake"><span>Pick Size</span>${stakePicker()}</div>
    </div>
    ${[...days].map(
      ([day, reports]) =>
        html`<section class="game-day">
          <h2 class="display">
            ${longDate(day)}<span>${reports.every(isReported) ? "Final" : countdownLabel(day)}</span>
          </h2>
          <ul>
            ${reports.map(reportRow)}
          </ul>
        </section>`,
    )}`;
};
