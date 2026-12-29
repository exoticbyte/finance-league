import { callProfit, settledCalls } from "../../games/calls.js";
import { session } from "../../games/state.js";
import { plural, signedCount, toneClass } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { emptyBox } from "../controls.js";

// Career profit across every closed trade and finished week, oldest first.
const WIDTH = 560;
const HEIGHT = 170;
const MARGIN = 10;

const profitEvents = () =>
  [
    ...settledCalls().map((call) => ({ day: call.done, at: call.at, profit: callProfit(call) })),
    ...session.profile.fives.map((week) => ({
      day: week.d,
      at: 0,
      profit: Math.round(week.stake * (week.x - 1)),
    })),
  ].sort((a, b) => a.day.localeCompare(b.day) || a.at - b.at);

export const profitChart = () => {
  const events = profitEvents();
  if (events.length < 2) return emptyBox("No results");
  const totals = [0];
  for (const { profit } of events) totals.push(totals.at(-1) + profit);
  const total = totals.at(-1);
  const [high, low] = [Math.max(...totals), Math.min(...totals)];

  const y = (value) => MARGIN + ((HEIGHT - 2 * MARGIN) * (high - value)) / Math.max(1, high - low);
  const zero = y(0).toFixed(1);
  const points = totals
    .map((value, index) => `${((WIDTH * index) / events.length).toFixed(1)} ${y(value).toFixed(1)}`)
    .join("L");
  return html`<svg
      class="profit-chart ${toneClass(total)}"
      viewBox="0 0 ${WIDTH} ${HEIGHT}"
      role="img"
      aria-label="Career profit and loss, ${signedCount(total)} over ${events.length} results"
      preserveAspectRatio="none"
    >
      <path class="zero-line" d="M0 ${zero}H${WIDTH}" />
      <path class="area" d="M0 ${zero}L${points}L${WIDTH} ${zero}Z" />
      <path class="left" d="M${points}" />
    </svg>
    <p class="profit-summary">
      <b class="${toneClass(total)}">${signedCount(total)}</b> · ${plural(events.length, "result")}, high
      ${signedCount(high)}, low ${signedCount(low)}
    </p>`;
};
