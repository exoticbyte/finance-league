import { market } from "./state.js";

// The connection to Twelve Data, the price provider, and its lookup limits.
const SERVER = "Twelve Data";
const ONE_MINUTE = 62_000; // two seconds of slack over the provider's clock

let recentLookups = []; // [time, count]

/** Lookups made in the last minute. */
export const lookupsThisMinute = () => {
  recentLookups = recentLookups.filter(([time]) => Date.now() - time < ONE_MINUTE);
  return recentLookups.reduce((sum, [, count]) => sum + count, 0);
};

export const countLookups = (count) => {
  recentLookups.push([Date.now(), count]);
  market.creditsUsed.n += count;
};

const parseTable = (text, separator) => {
  const [names, values] = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(separator));
  return values ? Object.fromEntries(names.map((name, index) => [name, values[index]])) : null;
};

// Several companies come back as JSON. A single one can be a two-line table instead.
export const readReply = (reply, separator = ";") => {
  let value = reply?.payload ?? reply?.content?.find((block) => block.type === "text")?.text;
  if (typeof value?.result === "string") value = value.result;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      value = parseTable(value, separator); // not JSON, so it is the table form
    }
  }
  if (value?.result && typeof value.result === "object") value = value.result;
  return value && typeof value === "object" ? value : null;
};

export const askTwelveData = (tool, question) =>
  market.connector.callTool(SERVER, tool, question, { cache: false });

/** Asks how many lookups the plan allows. Checked twice a day. */
export const checkPlan = async () => {
  if (Date.now() - market.plan.at < 12 * 36e5) return;
  recentLookups.push([Date.now(), 1]);
  const usage = readReply(await askTwelveData("get_api_usage", {}), /[,;]/);
  if (!(Number(usage?.plan_limit) > 0)) return;
  market.plan = {
    min: Number(usage.plan_limit),
    day: Number(usage.plan_daily_limit) || 1e6,
    at: Date.now(),
  };
  market.creditsUsed = {
    d: new Date().toISOString().slice(0, 10),
    n: Number(usage.daily_usage) || 0,
  };
  recentLookups.push([Date.now(), Number(usage.current_usage) || 0]);
};
