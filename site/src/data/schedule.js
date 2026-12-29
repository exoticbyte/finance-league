import { easternTime, todayEastern } from "../lib/dates.js";
import { league, teamBySlug } from "./league.js";

// Confirmed report dates. Each entry holds what the team has to beat:
// { team: slug, day, time, source, after: last quarter's end, line: last quarter's revenue,
//   yearAgo, yearAgoResult, yearAgoQuarter }
export const reportSchedule = league.reportSchedule;

const BEFORE_OPEN = "06:00"; // assumed when only the day has been announced

/** Minutes into the day. */
const reportMinute = ({ time = BEFORE_OPEN }) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const isDue = (report) => {
  const now = easternTime();
  return now.day > report.day || (now.day === report.day && now.minutes >= reportMinute(report));
};

export const isReported = (report) => teamBySlug(report.team).stats.quarterEnd > report.after;

export const nextReport = (team) =>
  reportSchedule.find((report) => report.team === team.slug && !isReported(report));

/**
 * Once a report is due nobody can open or cancel a pick on it, so a result can't be
 * bet on after it's out.
 */
export const picksLocked = (team) => {
  const report = nextReport(team);
  return !!report && isDue(report);
};

/** Every confirmed report still to come, soonest first. */
export const waitingReports = () => reportSchedule.filter((report) => !isReported(report));

/** Everyone reporting on the next report day. */
export const upcomingReports = () => {
  const waiting = waitingReports();
  return waiting.filter((report) => report.day === waiting[0].day);
};

/** Adds a date, or moves one that has changed, and keeps the list in order. */
export const setReport = (report) => {
  const index = reportSchedule.findIndex((other) => other.team === report.team);
  if (index >= 0) reportSchedule.splice(index, 1, report);
  else reportSchedule.push(report);
  reportSchedule.sort((a, b) => a.day.localeCompare(b.day) || reportMinute(a) - reportMinute(b));
};

// ---- Wording ----

export const daysUntil = (day) => Math.round((Date.parse(day) - Date.parse(todayEastern())) / 864e5);

export const countdownLabel = (day) => {
  const days = daysUntil(day);
  if (days < 0) return "Awaiting Results";
  if (days === 0) return "Today";
  return days === 1 ? "Tomorrow" : `${days} Days`;
};

/** "Thu, Jan 14" */
export const weekdayDate = (day) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** "Thursday, January 14" */
export const longDate = (day) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

export const reportClock = ({ time }) => {
  if (!time) return "Before the Open";
  const [hours, minutes] = time.split(":");
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "AM" : "PM"} ET`;
};
