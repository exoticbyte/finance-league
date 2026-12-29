import { conferences, teamBySlug, teams } from "../data/league.js";
import { isDay } from "../lib/dates.js";

// Coverage: the companies whose pages a visitor has opened, saved as team -> first day.

/** Drops anything in saved data that isn't a team and a day. */
export const cleanViews = (saved) =>
  Object.fromEntries(
    Object.entries(saved && typeof saved === "object" ? saved : {}).filter(
      ([slug, day]) => teamBySlug(slug) && isDay(day),
    ),
  );

/** Two devices' views together, keeping the earlier day of each. */
export const mergeViews = (first, second) => {
  const merged = { ...first };
  for (const [slug, day] of Object.entries(second)) {
    if (!merged[slug] || day < merged[slug]) merged[slug] = day;
  }
  return merged;
};

export const viewCount = (views) => Object.keys(views).length;

export const coverageByConference = (views) =>
  conferences.map((conference) => {
    const members = teams.filter((team) => team.conference === conference.slug);
    return { conference, viewed: members.filter(({ slug }) => views[slug]).length, count: members.length };
  });

export const conferencesCovered = (views) =>
  coverageByConference(views).filter(({ viewed, count }) => viewed === count).length;

/** Companies covered by the end of each day, starting from none. */
export const coverageCurve = (views) => {
  const byDay = Map.groupBy(Object.values(views), (day) => day);
  const totals = [0];
  for (const day of [...byDay.keys()].sort()) totals.push(totals.at(-1) + byDay.get(day).length);
  return totals;
};
