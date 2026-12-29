import { easternTime, shiftDay, todayEastern } from "../lib/dates.js";
import { page } from "../lib/page.js";
import { reportProblem } from "../lib/report.js";
import { load, save } from "../lib/storage.js";
import { isMarketHours } from "./hours.js";
import { parseQuotes, quotedAt, saveQuotes } from "./quotes.js";
import { market } from "./state.js";
import { askTwelveData, countLookups, lookupsThisMinute, readReply } from "./twelve-data.js";

// Daily closing prices. Games settle on these, never on a price from the middle of a day.
/** The S&P 500, through the fund that tracks it. */
export const BENCHMARK = "SPY";

const PER_CALL = 7;
let isLoading = false;

const wait = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds));

const parseCloses = (reply) =>
  Object.fromEntries(
    Object.entries(readReply(reply) || {})
      .filter(([, series]) => Array.isArray(series?.values))
      .map(([ticker, series]) => [
        ticker.toUpperCase(),
        series.values
          .map((row) => [String(row.datetime).slice(0, 10), Number(row.close)])
          .filter(([, close]) => close > 0)
          .sort(([a], [b]) => a.localeCompare(b)),
      ]),
  );

// Waits up to a minute and a half for enough lookups to be free.
const waitForLookups = async (count) => {
  for (let tries = 0; tries < 40; tries++) {
    if (!market.isFetching && lookupsThisMinute() + count <= Math.max(8, market.plan.min)) return true;
    await wait(2500);
  }
  return false;
};

/** Closing prices since a day, for some tickers and the S&P 500. Null when they can't be had. */
export const fetchClosingPrices = async (tickers, since) => {
  if (!market.connector || isLoading || !["ok", "wait"].includes(market.status)) return null;
  isLoading = true;
  market.closingPricesQueued = true;
  const others = [...new Set(tickers)].filter((ticker) => ticker !== BENCHMARK);
  const found = {};
  try {
    for (let start = 0; start < Math.max(1, others.length); start += PER_CALL) {
      const batch = [BENCHMARK, ...others.slice(start, start + PER_CALL)];
      if (!(await waitForLookups(batch.length))) return null;
      countLookups(batch.length);
      const reply = await askTwelveData("get_time_series", {
        symbol: batch.join(","),
        interval: "1day",
        start_date: since,
        end_date: shiftDay(todayEastern(), 1),
        country: "United States",
      });
      Object.assign(found, parseCloses(reply));
    }
    saveQuotes();
    save("allowedClosingPrices", 1);
    market.closingPricesError = "";
    market.closingPrices = { ...market.closingPrices, ...found };
    return found;
  } catch (error) {
    market.closingPricesError = error?.code || "error";
    reportProblem("closing prices did not load", error);
    return null;
  } finally {
    isLoading = false;
    market.closingPricesQueued = false;
  }
};

export const isLoadingClosingPrices = () => isLoading;

// Asks for access while the visitor is here, not days later when a game settles.
export const requestClosingPrices = async (isRetry = false) => {
  if (!market.connector || (load("allowedClosingPrices") && !isRetry)) return false;
  await fetchClosingPrices([], shiftDay(todayEastern(), -6));
  page.redrawPlay();
  return !market.closingPricesError;
};

// The S&P 500 isn't a team, so its live price is asked for separately, every ten minutes at most.
export const refreshBenchmark = async () => {
  const isRecent = Date.now() - (market.quotes[BENCHMARK]?.receivedAt || 0) < 6e5;
  const hasRoom = lookupsThisMinute() < market.plan.min;
  if (!isMarketHours() || !["ok", "wait"].includes(market.status) || isRecent || !hasRoom) return false;
  countLookups(1);
  try {
    const [row] = parseQuotes(
      await askTwelveData("get_quote", { symbol: BENCHMARK, country: "United States" }),
    );
    if (!(Number(row?.close) > 0)) return false;
    market.quotes[BENCHMARK] = {
      price: Number(row.close),
      change: Number(row.percent_change) || 0,
      quotedAt: quotedAt(row),
      receivedAt: Date.now(),
    };
    saveQuotes();
    return true;
  } catch (error) {
    reportProblem("the S&P 500 price did not load", error);
    return false;
  }
};

/** Today's live price, when a quote from today exists. */
export const livePriceToday = (ticker) => {
  const quote = market.quotes[ticker];
  return quote && easternTime(new Date(quote.quotedAt)).day === todayEastern() ? quote.price : 0;
};
