import { html } from "./html.js";

// How numbers and dates are written. A missing value is always an en dash.
const BLANK = "–";
const MINUS = "−";

const isMissing = (value) => value === null || value === undefined || !Number.isFinite(value);

const signOf = (value) => (value > 0 ? "+" : value < 0 ? MINUS : "");

// ---- Dates ----

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const monthName = (day) => MONTHS[day.slice(5, 7) - 1];

/** "Dec 23, 2026" */
export const formatDate = (day, withYear = true) => {
  const [year, , date] = day.split("-").map(Number);
  return `${monthName(day).slice(0, 3)} ${date}${withYear ? `, ${year}` : ""}`;
};

/** "Q3 2026", or "Q3 ’26" where room is short. */
export const formatQuarter = (day, isShort = false) => {
  const [year, month] = day.split("-").map(Number);
  const quarter = Math.ceil(month / 3);
  return isShort ? `Q${quarter} ’${String(year).slice(2)}` : `Q${quarter} ${year}`;
};

/** Moves a "Q3 2026" label forward or back. */
export const shiftQuarter = (label, count) => {
  const [quarter, year] = [Number(label[1]), Number(label.slice(3))];
  const position = year * 4 + quarter - 1 + count;
  return `Q${(position % 4) + 1} ${Math.floor(position / 4)}`;
};

// ---- Money and numbers ----

/** Amounts are stored in millions of dollars: 50172 is "$50.17B". */
export const formatMoney = (millions, decimals = 2) => {
  if (isMissing(millions)) return BLANK;
  const size = Math.abs(millions);
  const sign = millions < 0 ? MINUS : "";
  if (size >= 1e6) return `${sign}$${(size / 1e6).toFixed(decimals)}T`;
  if (size >= 999.5) return `${sign}$${(size / 1000).toFixed(decimals)}B`;
  return `${sign}$${size.toFixed(size >= 100 ? 0 : 1)}M`;
};

export const formatPrice = (price) =>
  `$${price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A signed number. One that rounds to zero has no sign. */
const signed = (value, decimals) => {
  const size = Math.abs(value).toFixed(decimals);
  return Number(size) ? signOf(value) + size : size;
};

export const formatPercent = (value, decimals = 1) =>
  isMissing(value) ? BLANK : `${signed(value, decimals)}%`;

/** Points above or below a conference. */
export const formatPoints = (value) => (isMissing(value) ? BLANK : signed(value, 1));

export const formatCount = (number) => Math.round(number).toLocaleString("en-US");

export const signedCount = (number) => signOf(number) + formatCount(Math.abs(number));

export const ordinal = (number) => {
  const endings = { one: "st", two: "nd", few: "rd", other: "th" };
  return number + endings[new Intl.PluralRules("en-US", { type: "ordinal" }).select(number)];
};

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const initials = (name) => {
  const letters = name
    .replace(/[^\p{L}\s-]/gu, "")
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((word) => word[0]);
  return letters.length > 1 ? letters[0] + letters.at(-1) : letters.join("");
};

// ---- Up and down ----

/** Green for up, red for down. */
export const toneClass = (value) => (value > 0 ? "up" : value < 0 ? "down" : "");

export const changeChip = (value, decimals = 1) =>
  html`<span class="change ${toneClass(value)}">${formatPercent(value, decimals)}</span>`;

export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);
