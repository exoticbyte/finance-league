import { teams } from "../data/league.js";
import { save } from "../lib/storage.js";
import { isMarketHours, lastCloseTime } from "./hours.js";
import { market } from "./state.js";
import { readReply } from "./twelve-data.js";

// The latest share price of every listed team.
export const listedTeams = teams.filter((team) => team.ticker);

/** The team's latest quote, or null when there isn't one. */
export const quoteFor = (team) => (team.ticker && !team.soldTo && market.quotes[team.ticker]) || null;

export const quotedTeams = () => listedTeams.filter(quoteFor);

/** Prices replace revenue around the site once most teams have one. */
export const showsPrices = () => quotedTeams().length >= listedTeams.length * 0.6;

export const latestQuoteTime = () => Math.max(0, ...quotedTeams().map((team) => quoteFor(team).quotedAt));

const NO_PRICE_STATES = ["off", "server_not_connected", "blocked_by_policy", "not_in_manifest"];

export const pricesUnavailable = () => NO_PRICE_STATES.includes(market.status) && !quotedTeams().length;

/** A call only starts from a price that is current, never one saved hours ago. */
export const isQuoteFresh = (team) => {
  const quote = quoteFor(team);
  return (
    !!quote && (isMarketHours() ? Date.now() - quote.receivedAt < 9e5 : quote.receivedAt > lastCloseTime())
  );
};

export const saveQuotes = () =>
  save("quotes", { px: market.quotes, plan: market.plan, used: market.creditsUsed });

// ---- Reading a reply ----

/** When the exchange gave this price, in milliseconds. The service counts in seconds. */
export const quotedAt = (row) =>
  1000 * (Number(row.last_quote_at) || Number(row.timestamp) || Math.floor(Date.now() / 1000));

const ALIASES = {
  fis: "fidelitynational",
  aig: "americaninternational",
  fico: "fairisaac",
};

const plainName = (name) =>
  String(name || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]/g, "");

// A ticker can belong to another company on another exchange, so the name has to match too.
const isSameCompany = (team, name) => {
  const firstWord = team.name.replace(/^The /, "").split(/\s+/)[0];
  return plainName(name).includes(ALIASES[team.slug] || plainName(firstWord));
};

export const parseQuotes = (reply) => {
  const value = readReply(reply);
  if (!value) return [];
  return value.symbol ? [value] : Object.values(value).filter((row) => row?.symbol);
};

/** Keeps the quotes that check out. Returns [team, previousQuote] pairs. */
export const storeQuotes = (rows, asked) => {
  const now = Date.now();
  const stored = [];
  for (const row of rows) {
    const team = asked.find(({ ticker }) => ticker === String(row.symbol).toUpperCase());
    const price = Number(row.close);
    const change = Number(row.percent_change);
    if (!team || !(price > 0) || !Number.isFinite(change) || row.currency !== "USD") continue;
    if (!isSameCompany(team, row.name)) {
      market.skippedTickers[team.ticker] = 1;
      continue;
    }
    const year = row.fifty_two_week || {};
    stored.push([team, market.quotes[team.ticker]]);
    market.quotes[team.ticker] = {
      price,
      change,
      low: Number(year.low ?? row.fifty_two_week_low) || 0,
      high: Number(year.high ?? row.fifty_two_week_high) || 0,
      quotedAt: quotedAt(row),
      receivedAt: now,
    };
    market.isOpen = isMarketHours() && String(row.is_market_open) === "true";
  }
  for (const team of asked) {
    if (!stored.some(([other]) => other === team)) {
      market.skippedTickers[team.ticker] = (market.skippedTickers[team.ticker] || 0) + 1;
    }
  }
  return stored;
};
