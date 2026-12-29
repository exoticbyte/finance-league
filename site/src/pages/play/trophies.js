import { conferenceBySlug, conferences, teamBySlug, teams } from "../../data/league.js";
import { conferencesCovered, viewCount } from "../../games/coverage.js";
import { callRecord } from "../../games/profile.js";
import { LEVELS } from "../../games/rules.js";
import { session } from "../../games/state.js";
import { formatCount } from "../../lib/format.js";
import { html } from "../../lib/html.js";

// Trophies on the profile page.
const weeksWhere = (test) => session.profile.fives.filter(test).length;

// count: how far along the visitor is. goal: when it's won.
const TROPHIES = [
  {
    name: "Full Conference",
    how: "View every company in a conference",
    icon: "M3 6h7v12H3zM14 6h7v12h-7M10 12h4",
    count: () => conferencesCovered(session.profile.seen),
    goal: () => 1,
  },
  {
    name: "Full League",
    how: `View all ${teams.length} companies`,
    icon: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    count: () => viewCount(session.profile.seen),
    goal: () => teams.length,
  },
  {
    name: "First Trade",
    how: "Open a position",
    icon: "M5 19V9M5 13h0M12 19V5M19 19v-8M3 21h18",
    count: () => session.profile.calls.length,
    goal: () => 1,
  },
  {
    name: "Ten Wins",
    how: "Close 10 trades in profit",
    icon: "M4 12l5 5L20 6",
    count: () => callRecord().ok,
    goal: () => 10,
  },
  {
    name: "Win Streak",
    how: "Win 5 trades in a row",
    icon: "M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-4 1-8z",
    count: () => callRecord().best,
    goal: () => 5,
  },
  {
    name: "Long Odds",
    how: "Win a trade that paid 4x or better",
    icon: "M4 7l6 6 3-3 7 8M20 12v6h-6",
    count: () => session.profile.calls.filter((call) => call.ok && call.x >= 4).length,
    goal: () => 1,
  },
  {
    name: "Diversified",
    how: "Trade every ranked conference",
    icon: "M12 3v9l6 6M12 21a9 9 0 100-18 9 9 0 000 18z",
    count: () => {
      const traded = session.profile.calls.map((call) => teamBySlug(call.t).conference);
      return [...new Set(traded)].filter((slug) => conferenceBySlug(slug).ranked.length).length;
    },
    goal: () => conferences.filter((conference) => conference.ranked.length).length,
  },
  {
    name: "Top Three",
    how: "Finish a contest in the top three",
    icon: "M3 20v-6h6v6M9 20V9h6v11M15 20v-8h6v8M2 20h20",
    count: () => weeksWhere((week) => week.n && week.n <= 3),
    goal: () => 1,
  },
  {
    name: "Champion",
    how: "Win a weekly contest",
    icon: "M7 4h10v5a5 5 0 01-10 0zM7 6H3.5a4 4 0 004 4M17 6h3.5a4 4 0 01-4 4M12 14v4M8 20h8",
    count: () => weeksWhere((week) => week.n === 1),
    goal: () => 1,
  },
  {
    name: "Market Beater",
    how: "Beat the S&P 500 in 5 weeks",
    icon: "M20 5c-3 10-7 14-11 14a5 5 0 01-5-6c0-4 2-7 6-7 5 0 6 9 10 13",
    count: () => weeksWhere((week) => week.you > week.spy),
    goal: () => 5,
  },
  {
    name: "Seven-Day Streak",
    how: "Claim the daily bonus 7 days in a row",
    icon: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4",
    count: () => session.profile.best,
    goal: () => 7,
  },
  {
    name: "Senior Management",
    how: "Reach Managing Director",
    icon: "M4 21V5l10-2v18M14 9h6v12M8 8h2M8 12h2M8 16h2M3 21h18",
    count: () => session.profile.won,
    goal: () => LEVELS.find(([name]) => name === "Managing Director")[1],
  },
];

export const trophyCount = () => TROPHIES.length;

export const trophiesWon = () => TROPHIES.filter(({ count, goal }) => count() >= goal()).length;

const progress = (count, goal) =>
  html`<i class="trophy-bar"><u style="width:${((100 * count) / goal).toFixed(1)}%"></u></i
    ><small>${formatCount(count)} of ${formatCount(goal)}</small>`;

const trophyRow = (trophy) => {
  const goal = trophy.goal();
  const count = Math.min(trophy.count(), goal);
  return html`<li class="${count >= goal ? "on" : ""}">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="${trophy.icon}"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linejoin="round"
        stroke-linecap="round"
      /></svg
    ><span
      ><b>${trophy.name}</b
      ><small>${trophy.how}</small>${goal > 1 && count < goal ? progress(count, goal) : ""}</span
    >
  </li>`;
};

export const trophyCase = () =>
  html`<ul class="trophies">
    ${TROPHIES.map(trophyRow)}
  </ul>`;
