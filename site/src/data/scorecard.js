import { ui } from "../app/state.js";
import { league } from "./league.js";

// The numbers bankers and insurers are judged on. Figures, ranks and which way is
// better all come from SQL (sql/09_scorecard_and_head_to_head.sql).
export const scorecards = league.scorecards;

/** Metric -> [short name, what it means] */
export const METRIC_LABELS = {
  return_on_tangible_equity: ["Profit", "Earned on Each $100 of Shareholders’ Money"],
  efficiency_ratio: ["Costs", "Spent to Bring In Each $100"],
  cet1_ratio: ["Safety", "Cushion for Each $100 of Risky Loans"],
  net_interest_margin: ["Lending", "Earned on Each $100 Lent or Invested"],
  combined_ratio: ["Underwriting", "Paid Out for Each $100 of Premiums"],
  underlying_combined_ratio: ["Normal Year", "Paid Out for Each $100, Disasters Aside"],
  premium_growth: ["Growth", "Premiums Against a Year Ago"],
};

const everyMetric = (scorecard) =>
  Object.values(scorecard.teams).flatMap((entry) => Object.values(entry.metrics));

/** Whether any company also published figures without one-time items. */
export const hasAdjusted = (scorecard) =>
  everyMetric(scorecard).some(({ reported, adjusted }) => adjusted !== undefined && adjusted !== reported);

const usesAdjusted = (scorecard) => ui.showAdjusted && hasAdjusted(scorecard);

export const metricValue = (scorecard, slug, key) => {
  const metric = scorecard.teams[slug]?.metrics[key];
  return (usesAdjusted(scorecard) ? metric?.adjusted : metric?.reported) ?? null;
};

export const metricRank = (scorecard, slug, key) => {
  const metric = scorecard.teams[slug]?.metrics[key];
  return (usesAdjusted(scorecard) ? metric?.adjustedRank : metric?.reportedRank) ?? 0;
};

/** How many teams have a figure. */
export const metricCount = (scorecard, key) =>
  Object.keys(scorecard.teams).filter((slug) => metricValue(scorecard, slug, key) !== null).length;

/** A team's average place across the metrics that are ranked. Null with fewer than two. */
export const averageRank = (scorecard, slug) => {
  const ranks = scorecard.columns.map(({ key }) => metricRank(scorecard, slug, key)).filter(Boolean);
  return ranks.length > 1 ? ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length : null;
};

export const formatMetric = (key, value) => {
  if (value === null) return "–";
  const sign = key === "premium_growth" && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(key === "net_interest_margin" ? 2 : 1)}%`;
};
