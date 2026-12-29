import { conferenceBySlug, divisionColor, teamBySlug } from "../../data/league.js";
import { callLine, settledCalls } from "../../games/calls.js";
import { callRecord, clubName, saveProfile } from "../../games/profile.js";
import { session } from "../../games/state.js";
import { copyText } from "../../lib/clipboard.js";
import { easternTime, todayEastern } from "../../lib/dates.js";
import { formatDate } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { clubCrest } from "../../ui/club-crest.js";
import { emptyBox, statList } from "../../ui/controls.js";
import { crest } from "../../ui/crest.js";
import { conferenceIcon } from "../../ui/icons.js";

// A one-page record of the visitor's calls and the reasoning behind them, made to be shared.
const CALLS_SHOWN = 10;

/** Wins and losses by conference, best first. */
export const conferenceRecords = () => {
  const settled = settledCalls().filter((call) => !call.push);
  const byConference = Map.groupBy(settled, (call) => teamBySlug(call.t).conference);
  return [...byConference]
    .map(([slug, calls]) => {
      const won = calls.filter((call) => call.ok).length;
      return { conference: conferenceBySlug(slug), won, lost: calls.length - won, rate: won / calls.length };
    })
    .sort((a, b) => b.rate - a.rate || b.won + b.lost - (a.won + a.lost));
};

const reportData = () => {
  const settled = settledCalls().filter((call) => !call.push);
  const explained = settled.filter((call) => call.why);
  return {
    record: callRecord(),
    conferences: conferenceRecords(),
    explained: explained.length,
    shown: [...explained, ...settled.filter((call) => !call.why)].slice(0, CALLS_SHOWN),
  };
};

const percentRight = ({ ok, n }) => Math.round((100 * ok) / n);

const callEntry = (call) => {
  const team = teamBySlug(call.t);
  return html`<li>
    ${crest(team)}
    <div>
      <b>${team.name}</b
      ><small>${callLine(call)}</small
      >${call.why ? html`<p>${call.tag ? html`<b>${call.tag}</b>` : ""}${call.why}</p>` : ""}
    </div>
    <time>${formatDate(easternTime(new Date(call.at)).day)}</time
    ><em class="${call.ok ? "up" : "down"}">${call.ok ? "Win" : "Loss"}</em>
  </li>`;
};

const reportHeader = (hasRecord) =>
  html`<header>
    <div>
      ${clubCrest()}
      <div>
        <h2 class="display">${clubName()}</h2>
        <input
          id="report-role"
          type="text"
          maxlength="40"
          value="${session.profile.pos}"
          placeholder="Target role"
          aria-label="Target role"
        />
      </div>
    </div>
    <div class="report-date">
      <b>Performance Report</b><small>${formatDate(todayEastern())}</small
      ><button class="button primary" data-copy-report ${hasRecord ? "" : "disabled"}>Copy Report</button>
    </div>
  </header>`;

const reportNumbers = ({ record, conferences, explained }) => {
  const weeks = session.profile.fives;
  const beaten = weeks.filter((week) => week.you > week.spy).length;
  return statList([
    [record.n, "Closed Trades"],
    [record.n ? `${percentRight(record)}%` : "–", "Win Rate"],
    [explained, "With Thesis"],
    [conferences.length, "Conferences Covered"],
    [weeks.length ? `${beaten} of ${weeks.length}` : "–", "Weeks Ahead of S&P 500"],
  ]);
};

const conferenceEntry = ({ conference, won, lost }) =>
  html`<li style="${divisionColor(conference.division)}">
    ${conferenceIcon(conference)}<b>${conference.name}</b><span>${won}–${lost}</span>
  </li>`;

const NO_CALLS = html`<a class="button primary" href="#play-calls">Open a Position</a>`;

export const scoutingReport = () => {
  const data = reportData();
  const { record, conferences, shown } = data;
  return html`<article class="report">
    ${reportHeader(record.n > 0)} ${reportNumbers(data)}
    ${
      conferences.length
        ? html`<ul class="report-conferences">
            ${conferences.map(conferenceEntry)}
          </ul>`
        : ""
    }
    ${
      shown.length
        ? html`<ol class="report-calls">
            ${shown.map(callEntry)}
          </ol>`
        : emptyBox("No closed trades", NO_CALLS)
    }
  </article>`;
};

const reportText = () => {
  const { record, conferences, shown } = reportData();
  const callText = (call) => {
    const result = call.ok ? "WIN " : "LOSS";
    const day = formatDate(easternTime(new Date(call.at)).day);
    const reason = call.why ? `\n      ${call.tag ? `${call.tag}: ` : ""}${call.why}` : "";
    return `${result}  ${day}  ${teamBySlug(call.t).name}: ${callLine(call)}${reason}`;
  };
  return [
    `${clubName()}, Finance League Performance Report`,
    ...(session.profile.pos ? [`Target role: ${session.profile.pos}`] : []),
    `As of ${formatDate(todayEastern())}`,
    "",
    `Closed trades: ${record.n}`,
    `Win rate: ${record.n ? percentRight(record) : 0}%`,
    `Conferences: ${conferences.map(({ conference, won, lost }) => `${conference.name} ${won}-${lost}`).join(", ")}`,
    "",
    ...shown.map(callText),
  ].join("\n");
};

const copyReport = async (button) => {
  const copied = await copyText(reportText());
  button.textContent = copied ? "Copied" : "Copying Blocked";
  setTimeout(() => (button.textContent = "Copy Report"), 1800);
};

export const reportClicks = { "[data-copy-report]": copyReport };

export const saveTargetRole = (field) => {
  session.profile.pos = field.value.trim().slice(0, 40);
  saveProfile();
};
