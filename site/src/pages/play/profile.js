import { ui } from "../../app/state.js";
import { divisionColor, teams } from "../../data/league.js";
import { conferencesCovered, viewCount } from "../../games/coverage.js";
import { callRecord, clubName, levelIndex } from "../../games/profile.js";
import { LEVELS, STAKE_SIZES } from "../../games/rules.js";
import { session } from "../../games/state.js";
import { mixColors } from "../../lib/color.js";
import { formatCount, formatDate, monthName, signedCount, toneClass } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { page } from "../../lib/page.js";
import { accountButtons } from "../../ui/account-tag.js";
import { profitChart } from "../../ui/charts/profit-chart.js";
import { clubCrest, clubInitials } from "../../ui/club-crest.js";
import { conferenceRow } from "../../ui/conference-row.js";
import { emptyBox, segmentedControl, statList } from "../../ui/controls.js";
import { conferenceIcon } from "../../ui/icons.js";
import { coverageSection } from "./coverage.js";
import { perkTable } from "./perks.js";
import { conferenceRecords, scoutingReport } from "./scouting-report.js";
import { trophiesWon, trophyCase, trophyCount } from "./trophies.js";

// The profile page: career, scouting report, trophies, history and followed teams.
const savedLabel = () => (session.cloudDoc ? "Saved to Your Account" : "Saved in This Browser");

const guestCard = () =>
  html`<section class="guest-card">
    <div>
      <h1 class="display">Guest</h1>
      <p class="tags"><span>Saved in This Browser Only</span></p>
      ${statList([
        [formatCount(session.profile.coins), "Coins"],
        [callRecord().n, "Trades"],
      ])}
      ${accountButtons()}
    </div>
    ${perkTable()}
  </section>`;

const rungFill = (index, level) => {
  if (index !== level) return index < level ? 100 : 0;
  const next = LEVELS[index + 1];
  if (!next) return 100;
  const [, from] = LEVELS[index];
  return Math.max(2, (100 * (session.profile.won - from)) / (next[1] - from));
};

const levelLadder = () => {
  const level = levelIndex();
  return html`<ol class="career-ladder" aria-label="Career ladder">
    ${LEVELS.map(
      ([name, needed], index) =>
        html`<li
          class="${index < level ? "past" : index === level ? "now" : ""}"
          ${index === level ? html`aria-current="step"` : ""}
        >
          <i><u style="width:${rungFill(index, level).toFixed(1)}%"></u></i><b>${name}</b
          ><small>${needed ? `${formatCount(needed)} Profit` : "Starting Level"}</small
          ><small>Limit ${formatCount(STAKE_SIZES[index].at(-1))}</small>
        </li>`,
    )}
  </ol>`;
};

const edgeByConference = () => {
  const records = conferenceRecords().slice(0, 6);
  if (!records.length) return html`<p class="note">No results</p>`;
  return html`<ul class="conference-records">
    ${records.map(
      ({ conference, won, lost, rate }) =>
        html`<li style="${divisionColor(conference.division)}">
          ${conferenceIcon(conference)}<b>${conference.name}</b><i><u style="width:${100 * rate}%"></u></i
          ><span>${won}–${lost}</span>
        </li>`,
    )}
  </ul>`;
};

const statsTab = () =>
  html`${coverageSection()}
    <h2 class="display section-title">Career</h2>
    ${levelLadder()}
    <div class="profile-grid">
      <section>
        <h2 class="heading">Career P&amp;L</h2>
        ${profitChart()}
      </section>
      <section>
        <h2 class="heading">Win Rate by Conference</h2>
        ${edgeByConference()}
      </section>
    </div>`;

const historyTab = () =>
  session.profile.log.length
    ? html`<ul class="coin-log">
        ${session.profile.log
          .slice(0, 30)
          .map(
            (entry) =>
              html`<li>
                <span>${entry.t}</span><small>${formatDate(entry.d, false)}</small
                ><b class="${toneClass(entry.a)}">${entry.a ? signedCount(entry.a) : "–"}</b>
              </li>`,
          )}
      </ul>`
    : emptyBox("No activity");

const followingTab = () => {
  const followed = teams
    .filter((team) => session.followed.has(team.slug))
    .sort((a, b) => (a.rank || 999) - (b.rank || 999));
  if (!followed.length) {
    return emptyBox("No teams followed", html`<a class="button primary" href="#following">Select Teams</a>`);
  }
  return html`<ol class="conference-table watchlist">
      ${followed.map((team) => conferenceRow(team))}
    </ol>
    <a class="button" href="#following">Edit</a>`;
};

const TABS = {
  over: ["Overview", statsTab],
  rep: ["Report", scoutingReport],
  tro: ["Awards", trophyCase],
  log: ["Activity", historyTab],
  watch: ["Following", followingTab],
};

const toNextLevel = () => {
  const next = LEVELS[levelIndex() + 1];
  return next ? `${formatCount(next[1] - session.profile.won)} to ${next[0]}` : "Highest Level";
};

const profileHeader = () => {
  const { c: color, coins, won, pos: role, j: joined, seen } = session.profile;
  const record = callRecord();
  // The name shrinks to fit its longest word.
  const longestWord = Math.max(
    6,
    ...clubName()
      .split(/\s+/)
      .map((word) => word.length),
  );
  return html`<section
    class="profile-header"
    style="--club:${color};--club-dark:${mixColors(color, "#0a0b0d", 0.72)}"
  >
    <span class="profile-ghost" aria-hidden="true">${clubCrest()}</span
    ><button class="club-link" data-edit-club aria-label="${clubInitials()}, edit profile">
      ${clubCrest()}
    </button>
    <div class="profile-text">
      <p class="rank">
        <b>${LEVELS[levelIndex()][0]}</b><span>${trophiesWon()} of ${trophyCount()} Awards</span>
      </p>
      <h1 class="display" style="--longest-word:${longestWord}">${clubName()}</h1>
      ${role ? html`<p class="next-level">${role}</p>` : ""}
      <p class="tags">
        ${joined ? html`<span>Member Since ${monthName(joined).slice(0, 3)} ${joined.slice(0, 4)}</span>` : ""}<span
          >${toNextLevel()}</span
        ><span>${savedLabel()}</span>
      </p>
    </div>
    <button class="button" data-edit-club>Edit Profile</button>
    ${statList([
      [formatCount(coins), "Coins"],
      [formatCount(won), "Career Profit"],
      [record.n ? `${record.ok}–${record.n - record.ok}` : "–", "Trades"],
      [record.n ? `${Math.round((100 * record.ok) / record.n)}%` : "–", "Win Rate"],
      [viewCount(seen), "Companies Viewed"],
      [conferencesCovered(seen), "Conferences Completed"],
    ])}
  </section>`;
};

export const profilePage = () => {
  if (!session.profile.m) return guestCard();
  const [, tab] = TABS[ui.profileTab] || TABS.over;
  return html`${profileHeader()}
    <div class="profile-sections">
      ${segmentedControl(
        "profile-tab",
        ui.profileTab,
        Object.entries(TABS).map(([key, [name]]) => [key, name]),
        "Profile",
      )}
    </div>
    ${tab()}`;
};

export const profileClicks = {
  "[data-profile-tab]": (button) => {
    ui.profileTab = button.dataset.profileTab;
    page.redraw(`[data-profile-tab="${ui.profileTab}"]`);
  },
};
