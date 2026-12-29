import { reportProblem } from "./report.js";

// Everything this browser remembers. The names on the right are the ones already
// saved on people's devices, so they can't change.
const KEYS = {
  profile: "fl-club",
  followed: "dc-follow",
  loggedOut: "fl-logged-out",
  staysGuest: "fl-guest",
  owner: "fl-owner",
  sawIntro: "fl-intro",

  results: "fl-results",
  counted: "fl-counted",
  leaders: "fl-leaders",
  history: "fl-history",
  next: "fl-next",
  pulse: "fl-pulse",
  headlines: "fl-news",

  quotes: "fl-quotes",
  closingPrices: "fl-barsv",
  allowedClosingPrices: "fl-bars",
};

export const load = (name, fallback = null) => {
  try {
    return JSON.parse(localStorage.getItem(KEYS[name])) ?? fallback;
  } catch (error) {
    reportProblem(`could not read saved ${name}`, error);
    return fallback;
  }
};

export const save = (name, value) => {
  try {
    localStorage.setItem(KEYS[name], JSON.stringify(value));
  } catch (error) {
    reportProblem(`could not save ${name}`, error);
  }
};

export const forget = (name) => {
  try {
    localStorage.removeItem(KEYS[name]);
  } catch (error) {
    reportProblem(`could not forget ${name}`, error);
  }
};
