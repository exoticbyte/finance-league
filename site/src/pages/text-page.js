import { live } from "../app/state.js";
import { league, teams } from "../data/league.js";
import { pulse } from "../data/live-updates.js";
import { outlets } from "../data/news.js";
import { currentSeason, rankedTeams } from "../data/ranking.js";
import { daysUntil, isReported, reportSchedule } from "../data/schedule.js";
import { isDay } from "../lib/dates.js";
import { accountService } from "../accounts/service.js";
import { isPublicSite } from "../lib/environment.js";
import { formatDate, formatQuarter, plural } from "../lib/format.js";
import { html } from "../lib/html.js";
import { clockLabel } from "../market/hours.js";
import { latestQuoteTime } from "../market/quotes.js";
import { market } from "../market/state.js";

// Sources, Terms and Privacy. The words live in content/sources.json and content/legal.json.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const textList = (entries) =>
  html`<dl class="sources">
    ${entries.map(
      ({ title, text, note }) =>
        html`<div>
          <dt>${title}</dt>
          <dd>${text}${note ? html`<small>${note}</small>` : ""}</dd>
        </div>`,
    )}
  </dl>`;

// ---- Data status ----

const timeAgo = (time) => {
  const minutes = Math.round((Date.now() - time) / MINUTE);
  if (minutes < 2) return "Just Now";
  if (minutes < 60) return `${minutes} Minutes Ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${plural(hours, "Hour")} Ago` : `${Math.round(hours / 24)} Days Ago`;
};

const newsStatus = () => {
  const [newest] = live.headlines;
  const time = pulse.news?.at || (newest && Date.parse(`${newest.date}T17:00:00Z`));
  if (!time) return { text: "Loading", isCurrent: false };
  // Without a check time, the newest story's date is only good to a day or two.
  return { text: timeAgo(time), isCurrent: Date.now() - time < (pulse.news ? 7 : 48) * HOUR };
};

const lineupStatus = () => {
  const checked = teams
    .map((team) => team.people[0]?.checked)
    .filter(isDay)
    .sort();
  if (!checked.length) return { text: "–", isCurrent: false };
  const [oldest, newest] = [checked[0], checked.at(-1)];
  return {
    text: `${formatDate(oldest, false)} to ${formatDate(newest, false)}`,
    isCurrent: Date.now() - Date.parse(oldest) < 21 * DAY,
  };
};

const resultStatus = () => {
  const isIn = (team) => formatQuarter(team.stats.quarterEnd) === currentSeason;
  return `${currentSeason}, ${rankedTeams.filter(isIn).length} of ${rankedTeams.length} Teams`;
};

const priceStatus = () => {
  const time = latestQuoteTime();
  if (!time) return { text: "Not Connected", isCurrent: false };
  return { text: `${market.isOpen ? "" : "Closed · "}${clockLabel(time)}`, isCurrent: true };
};

const statusTable = () => {
  const waiting = reportSchedule.filter((report) => !isReported(report));
  const isOnTime = waiting.every((report) => daysUntil(report.day) >= -1);
  const { next } = pulse;
  const rows = [
    { name: "News", ...newsStatus() },
    { name: "Earnings", text: resultStatus(), isCurrent: isOnTime },
    {
      name: "Report Dates",
      text: waiting.length ? `${waiting.length} Dates Set` : "Season Complete",
      isCurrent: isOnTime,
    },
    { name: "Leadership", ...lineupStatus() },
    {
      name: "Upcoming Events",
      text: next ? timeAgo(next.at) : `${teams.filter((team) => team.plans?.length).length} Teams`,
      isCurrent: isPublicSite || (!!next && Date.now() - next.at < 26 * HOUR),
    },
    { name: "Share Prices", ...priceStatus() },
  ];
  return html`<dl class="data-status">
    ${rows.map(
      ({ name, text, isCurrent }) =>
        html`<div class="${isCurrent ? "done" : ""}">
          <dt>
            <i></i>${name}<span class="visually-hidden">${isCurrent ? ", Current" : ", Not Current"}</span>
          </dt>
          <dd>${text}</dd>
        </div>`,
    )}
  </dl>`;
};

// ---- Pages ----

const { legal, sources } = league;

// Numbers that change are written {like this} in sources.json.
const withNumbers = (entry) => {
  const numbers = {
    chapters: teams.flatMap(({ story }) => story).length,
    figures: teams.flatMap((team) => team.figures).length,
  };
  const text = entry.text.replace(/\{(\w+)\}/g, (_, name) => numbers[name]);
  const showsOutlets = entry.title === "News" && live.headlines.length > 0;
  const stories = ` ${plural(live.headlines.length, "story", "stories")} from ${plural(outlets().size, "outlet")} now.`;
  return { ...entry, text: text + (showsOutlets ? stories : "") };
};

export const sourcesPage = () =>
  html`<div class="page text">
    <div class="page-header"><h1 class="display">Sources</h1></div>
    <h2 class="visually-hidden">Data Status</h2>
    ${statusTable()} ${textList(sources.map(withNumbers))}
  </div>`;

const legalPage = (title, entries) =>
  html`<div class="page text">
    <div class="page-header">
      <h1 class="display">${title}</h1>
      <p class="tags"><span>${formatDate(legal.updated)}</span></p>
    </div>
    ${textList(entries)}
  </div>`;

export const termsPage = () => legalPage("Terms", legal.terms);

const privacyText = () => {
  if (!isPublicSite) return legal.privacy;
  return accountService ? legal.privacyAccounts : legal.privacyPublic;
};

export const privacyPage = () => legalPage("Privacy", privacyText());
