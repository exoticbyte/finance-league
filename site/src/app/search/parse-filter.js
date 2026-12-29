import { formatMoney } from "../../lib/format.js";

// Turns plain words into a filter: "insurers growing over 10%" or "revenue above $5b".
const MEASURE_NAMES = {
  revenue: "revenue",
  yearGrowth: "growth",
  winShare: "quarters won",
  quarterGrowth: "last quarter",
};

// Checked in order, so longer names come before the shorter ones inside them.
const CONFERENCE_WORDS = [
  [/insur/, "insurance"],
  [/investment bank/, "banks"],
  [/commercial bank|big bank/, "bigbanks"],
  [/\bbanks?\b/, "bigbanks", "banks"],
  [/fintech/, "fintech"],
  [/payment/, "payments"],
  [/asset manag/, "assets"],
  [/wealth|broker/, "wealth"],
  [/private equity|private credit/, "private"],
  [/exchange/, "exchanges"],
  [/rating|research|data/, "data"],
];

const MEASURE = /(?<measure>revenue|sales|growth|growing|grew|up|win(?:s|ning|ners)?|won|quarter(?:ly)?)?/;
const COMPARISON = /(?<comparison>over|above|more than|at least|>=?|under|below|less than|at most|<=?)/;
const AMOUNT = /(?<dollar>\$?)\s*(?<number>\d+(?:\.\d+)?)\s*(?<unit>%|billion|million|bn|b|m)?/;
const RULE = new RegExp(`${MEASURE.source}[^\\d$<>]*?${COMPARISON.source}\\s*${AMOUNT.source}`, "g");

const measureFor = ({ measure = "", dollar, unit = "" }) => {
  if (dollar || /^[bm]/.test(unit) || /revenue|sales/.test(measure)) return "revenue";
  if (measure.startsWith("w")) return "winShare";
  if (measure.startsWith("quarter")) return "quarterGrowth";
  return unit === "%" || measure ? "yearGrowth" : "";
};

const readRules = (query) => {
  const ranges = {};
  const rules = [];
  for (const { groups } of query.matchAll(RULE)) {
    const measure = measureFor(groups);
    if (!measure) continue;
    const isFloor = /over|above|more|least|>/.test(groups.comparison);
    const isRevenue = measure === "revenue";
    const inMillions = (groups.unit || "").startsWith("m");
    const amount = Number(groups.number) * (isRevenue && !inMillions ? 1000 : 1);
    const [low = null, high = null] = ranges[measure] || [];
    ranges[measure] = isFloor ? [amount, high] : [low, amount];
    const shown = isRevenue ? formatMoney(amount, amount % 1000 ? 1 : 0) : `${groups.number}%`;
    rules.push(`${MEASURE_NAMES[measure]} ${isFloor ? "over" : "under"} ${shown}`);
  }
  if (!rules.length && /shrinking|falling|declining/.test(query)) {
    return [{ yearGrowth: [null, 0] }, ["shrinking"]];
  }
  if (!rules.length && /\bgrowing\b/.test(query)) return [{ yearGrowth: [0, null] }, ["growing"]];
  return [ranges, rules];
};

/** The filter and how to describe it, or null when the words don't hold one. */
export const parseFilter = (text) => {
  const query = text.toLowerCase();
  const [ranges, rules] = readRules(query);
  if (!rules.length) return null;
  const conferences = (CONFERENCE_WORDS.find(([pattern]) => pattern.test(query)) || []).slice(1);
  return { filter: { ranges, conferences }, rules: rules.join(", ") };
};
