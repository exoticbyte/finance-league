import {
  capitalize,
  formatMoney,
  formatPoints,
  formatQuarter,
  monthName,
  shiftQuarter,
} from "../lib/format.js";
import { conferenceBySlug, league, teams } from "./league.js";
import { currentPlans } from "./live-updates.js";
import { upcomingStarts } from "./news.js";
import { chiefExecutive } from "./people.js";
import { bracketFor } from "./playoffs.js";
import { currentSeason } from "./ranking.js";
import { longDate, nextReport } from "./schedule.js";
import { scorecards } from "./scorecard.js";

// What the Legacy tab works out: accolades, where a team stands, and what's coming.
export const nextQuarter = (quarterEnd) => shiftQuarter(formatQuarter(quarterEnd), 1);

export const bestQuarter = (team) =>
  team.quarters.reduce((best, quarter) => (quarter.revenue > best.revenue ? quarter : best));

/** "Founder", or how the company began when it wasn't one person: [label, text] */
export const originFact = ({ origin }) => {
  const isAPerson = !/^(Founded|Spun|Started|A |The National|The Chicago|Sears)/.test(origin);
  if (isAPerson) {
    const [names] = origin.split(", as ");
    return [/ and |,/.test(names) ? "Founders" : "Founder", origin];
  }
  const text = origin.replace(/^Founded (as|by) (the )?/, "").replace(/^Founded in /, "In ");
  return ["Origin", capitalize(text)];
};

// ---- Against the league ----

// value: higher or lower is better, as isHighBest says. Teams without one are left out.
const COMPARISONS = [
  {
    name: "Year Founded",
    best: "Oldest",
    value: (team) => team.founded,
    isHighBest: false,
    format: (year) => String(year),
  },
  {
    name: "Revenue",
    best: "Largest",
    value: (team) => team.stats?.revenue,
    isHighBest: true,
    format: (revenue) => `${formatMoney(revenue)} Quarterly`,
  },
  {
    name: "Growth Vs Conference",
    best: "Best",
    value: (team) => team.stats?.margin,
    isHighBest: true,
    format: (margin) => `${formatPoints(margin)} Points`,
  },
  {
    name: "CEO Tenure",
    best: "Longest",
    value: (team) => Number(chiefExecutive(team)?.since) || undefined,
    isHighBest: false,
    format: (year) => `Since ${year}`,
  },
];

export const leagueComparisons = (team) =>
  COMPARISONS.filter(({ value }) => value(team) !== undefined).map(
    ({ name, best, value, isHighBest, format }) => {
      const lead = (a, b) => (isHighBest ? value(b) - value(a) : value(a) - value(b));
      const compared = teams.filter((other) => value(other) !== undefined).sort(lead);
      return {
        name,
        best,
        place: 1 + compared.filter((other) => lead(other, team) < 0).length,
        count: compared.length,
        text: format(value(team)),
        leader: compared[0],
        leaderText: format(value(compared[0])),
      };
    },
  );

// ---- Accolades ----

const MOST_ACCOLADES = 5;

const playoffAccolades = (team) =>
  Object.keys(league.brackets)
    .sort((a, b) => (b.slice(3) + b[1]).localeCompare(a.slice(3) + a[1]))
    .flatMap((season) => {
      const bracket = bracketFor(season);
      const [final] = bracket?.rounds.at(-1) || [];
      if (final?.winner.team === team) return [{ when: season, title: "Playoff Champion", icon: "cup" }];
      if (final?.loser.team === team) return [{ when: season, title: "Playoff Finalist", icon: "cup" }];
      return [];
    });

const seasonAccolades = (team) => {
  const conference = conferenceBySlug(team.conference);
  const { wins, streak } = team.stats;
  const found = [];
  if (team.conferenceRank === 1 && conference.ranked.length > 2) {
    found.push({ when: currentSeason, title: `${conference.name} Leader`, icon: "medal" });
  }
  if (wins === team.quarters.length - 1) {
    found.push({ when: `${wins}–0`, title: "Undefeated", icon: "medal" });
  } else if (streak[0] === "W" && Number(streak.slice(1)) > 3) {
    found.push({ when: streak, title: "Winning Streak", icon: "medal" });
  }
  return found;
};

const scorecardAccolades = (team) => {
  const scorecard = scorecards[team.conference];
  const metrics = scorecard?.teams[team.slug]?.metrics;
  if (!metrics) return [];
  return scorecard.columns
    .filter(({ key }) => metrics[key]?.reportedRank === 1)
    .map(({ name }) => ({ when: scorecard.quarter, title: `Best ${name}`, icon: "medal" }));
};

/** From the league's own results, newest first, then membership of the S&P 500. */
export const accolades = (team) =>
  [
    ...(team.stats ? [...playoffAccolades(team), ...seasonAccolades(team), ...scorecardAccolades(team)] : []),
    ...(team.inIndexSince
      ? [{ when: `Since ${team.inIndexSince}`, title: "Member of the S&P 500", icon: "flag" }]
      : []),
  ].slice(0, MOST_ACCOLADES);

// ---- What's next ----

const MOST_PLANS = 4;

const monthAndDay = (day) => `${monthName(day)} ${Number(day.slice(8))}`;

const reportPlan = (team) => {
  const report = nextReport(team);
  if (!report) return [];
  return [
    {
      when: longDate(report.day).split(", ")[1],
      text: `${nextQuarter(report.after)} Results`,
      url: "#play-gameday",
      outlet: "Earnings Picks",
      until: report.day,
    },
  ];
};

const startPlans = (team) =>
  upcomingStarts()
    .filter((start) => start.team === team)
    .slice(0, 2)
    .map(({ move }) => ({
      when: monthAndDay(move.starts),
      text: `${move.name} Starts as ${move.role.replace(/^Next /, "")}`,
      url: move.source,
      outlet: "Article",
      until: move.starts,
    }));

const numberToBeat = (team) => {
  if (team.stats && !team.soldTo) {
    return [
      {
        when: nextQuarter(team.stats.quarterEnd),
        text: `Prior Quarter: ${formatMoney(team.stats.revenue)}`,
        url: "#play-calls",
        outlet: "Trading Desk",
      },
    ];
  }
  if (team.annualRevenue) {
    return [
      {
        when: "Next Annual Report",
        text: `Prior Year: ${formatMoney(team.annualRevenue.revenue, 1)}`,
        url: team.annualRevenue.source,
        outlet: "Annual Report",
      },
    ];
  }
  return [];
};

/** The report date, leaders about to start and sourced plans by date, then the number to beat. */
export const whatsNext = (team) => {
  const dated = [...reportPlan(team), ...startPlans(team), ...currentPlans(team)];
  dated.sort((a, b) => a.until.localeCompare(b.until));
  const plans = [...dated, ...numberToBeat(team)];
  return plans.slice(0, MOST_PLANS);
};
