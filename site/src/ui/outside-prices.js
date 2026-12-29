import { rankedTeams } from "../data/ranking.js";
import { html } from "../lib/html.js";

// The public site has no price connection, so it shows TradingView's free widget,
// which carries its own credit. incoming-data.js loads the script behind it.
const MOST_SHOWN = 15;
const LARGEST_SHOWN = 8;

const NASDAQ = new Set([
  ..."PYPL COIN HOOD AFRM UPST SOFI CHYM GEMI TROW LPLA NTRS SEIC IBKR".split(" "),
  ..."CG TPG CME NDAQ TW MORN FISV".split(" "),
]);

const exchangeOf = (ticker) => {
  if (ticker === "CBOE") return "CBOE";
  return NASDAQ.has(ticker) ? "NASDAQ" : "NYSE";
};

export const outsidePrices = (teams) => {
  const symbols = teams
    .filter((team) => team.ticker && !team.soldTo)
    .slice(0, MOST_SHOWN)
    .map(({ ticker }) => `${exchangeOf(ticker)}:${ticker}`);
  return html`<div class="outside-chart">
    <tv-ticker-tape
      symbols="${symbols.join(",")}"
      direction="vertical"
      item-size="compact"
      theme="dark"
    ></tv-ticker-tape>
  </div>`;
};

export const largestOutsidePrices = () =>
  outsidePrices(rankedTeams.toSorted((a, b) => b.stats.revenue - a.stats.revenue).slice(0, LARGEST_SHOWN));
