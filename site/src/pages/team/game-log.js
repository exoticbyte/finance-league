import { ui } from "../../app/state.js";
import { formatMoney, formatPercent, formatQuarter, toneClass } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { statList } from "../../ui/controls.js";

// The Game Log: every quarter is a game, won when revenue beats the quarter before.
/** The quarter being looked at: the one picked, or the latest. */
const openIndex = (team) => {
  const last = team.quarters.length - 1;
  const picked = ui.selectedQuarter;
  return picked > 0 && picked <= last ? picked : last;
};

const growth = (quarter, before) => (100 * (quarter.revenue - before.revenue)) / before.revenue;

const growthCell = (quarter, before) => {
  const change = before ? growth(quarter, before) : null;
  return html`<td class="${toneClass(change)}">${formatPercent(change)}</td>`;
};

const quarterButtons = (team) =>
  html`<div class="quarter-buttons" role="group" aria-label="Quarters, oldest first">
    ${team.quarters.slice(1).map((quarter, position) => {
      const index = position + 1;
      const result = team.results[index];
      const name = formatQuarter(quarter.end, true);
      return html`<button
        class="${result}"
        data-quarter-index="${index}"
        aria-pressed="${index === openIndex(team)}"
      >
        <i aria-hidden="true">${result}</i>${name}<span class="visually-hidden"
          >, ${result === "W" ? "win" : "loss"}</span
        >
      </button>`;
    })}
  </div>`;

const gameSummary = (team) => {
  const index = openIndex(team);
  const quarter = team.quarters[index];
  const [previous, yearAgo] = [team.quarters[index - 1], team.quarters[index - 4]];
  const isWin = team.results[index] === "W";
  const gap = formatMoney(Math.abs(quarter.revenue - previous.revenue));
  const previousName = formatQuarter(previous.end, true);
  const changes = [
    [formatPercent(growth(quarter, previous)), `Vs ${previousName}`, toneClass(growth(quarter, previous))],
  ];
  if (yearAgo) {
    const change = growth(quarter, yearAgo);
    changes.push([formatPercent(change), `Vs ${formatQuarter(yearAgo.end, true)}`, toneClass(change)]);
  }
  if (quarter.profit !== undefined) {
    const { profit, revenue } = quarter;
    const margin = `${profit < 0 ? "−" : ""}${Math.abs((100 * profit) / revenue).toFixed(0)}%`;
    changes.push([formatMoney(profit), profit < 0 ? "Loss" : "Profit", toneClass(profit)]);
    changes.push([margin, "Margin", toneClass(profit)]);
  }
  return html`<div class="quarter-detail">
    <div>
      <p class="verdict ${isWin ? "W" : "L"}">${isWin ? "Win" : "Loss"} · ${formatQuarter(quarter.end)}</p>
      <p class="display big">${formatMoney(quarter.revenue)}</p>
      <p>${isWin ? `${gap} above ${previousName}` : `${gap} below ${previousName}`}</p>
    </div>
    ${statList(changes)}
  </div>`;
};

const everyQuarter = (team) => {
  const hasProfit = team.quarters.some((quarter) => quarter.profit !== undefined);
  const row = (quarter, index) => {
    const result = team.results[index];
    return html`<tr data-quarter-index="${index}" aria-selected="${index === openIndex(team)}">
      <td>${formatQuarter(quarter.end)}</td>
      <td>${formatMoney(quarter.revenue)}</td>
      ${growthCell(quarter, team.quarters[index - 1])}${growthCell(quarter, team.quarters[index - 4])}
      ${hasProfit ? html`<td class="${toneClass(quarter.profit)}">${formatMoney(quarter.profit)}</td>` : ""}
      <td>${result ? html`<span class="result-letter ${result}">${result}</span>` : "–"}</td>
    </tr>`;
  };
  return html`<div class="scroll-sideways">
    <table class="quarter-table">
      <thead>
        <tr>
          <th>Quarter</th>
          <th>Revenue</th>
          <th>Vs Prior Quarter</th>
          <th>Year Over Year</th>
          ${hasProfit ? html`<th>Profit</th>` : ""}
          <th>Result</th>
        </tr>
      </thead>
      <tbody>
        ${team.quarters.map(row).toReversed()}
      </tbody>
    </table>
  </div>`;
};

export const gameLog = (team) =>
  html`<section class="game-log">
    <h2 class="heading">Game Log</h2>
    ${quarterButtons(team)}${gameSummary(team)}
    <details>
      <summary>All Quarters</summary>
      ${everyQuarter(team)}
    </details>
  </section>`;
