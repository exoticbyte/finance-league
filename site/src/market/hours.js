import { easternTime, shiftDay } from "../lib/dates.js";
import { formatDate } from "../lib/format.js";

// When the New York Stock Exchange is open.
const OPENS = 9 * 60 + 30;
const CLOSES = 16 * 60;
const CLOSES_EARLY = 13 * 60;

// Announced by the exchange through 2028.
const HOLIDAYS = new Set([
  "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31",
  "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
  "2028-01-17", "2028-02-21", "2028-04-14", "2028-05-29", "2028-06-19",
  "2028-07-04", "2028-09-04", "2028-11-23", "2028-12-25",
]); // prettier-ignore
const HALF_DAYS = new Set(["2026-12-24", "2027-11-26", "2028-07-03", "2028-11-24"]);

export const isTradingDay = (day) => {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return weekday > 0 && weekday < 6 && !HOLIDAYS.has(day);
};

export const closingMinute = (day) => (HALF_DAYS.has(day) ? CLOSES_EARLY : CLOSES);

export const isMarketHours = () => {
  const { day, minutes } = easternTime();
  return isTradingDay(day) && minutes >= OPENS && minutes <= closingMinute(day);
};

/** True once a day's official closing price should be out. */
export const isDayClosed = (day) => {
  const now = easternTime();
  return day < now.day || (day === now.day && now.minutes >= closingMinute(day) + 5);
};

/** When the market last closed, in milliseconds. */
export const lastCloseTime = () => {
  const { day, minutes } = easternTime();
  if (isTradingDay(day) && minutes > closingMinute(day)) {
    return Date.now() - (minutes - closingMinute(day)) * 6e4;
  }
  for (let daysAgo = 1; daysAgo < 8; daysAgo++) {
    const earlier = shiftDay(day, -daysAgo);
    if (isTradingDay(earlier)) {
      return Date.now() - (minutes + daysAgo * 1440 - closingMinute(earlier)) * 6e4;
    }
  }
  return 0;
};

/** "Today, 3:42 PM ET" */
export const clockLabel = (time) => {
  const { day, minutes } = easternTime(new Date(time));
  const hour = Math.floor(minutes / 60);
  const clock = `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  return `${day === easternTime().day ? "Today" : formatDate(day, false)}, ${clock} ET`;
};
