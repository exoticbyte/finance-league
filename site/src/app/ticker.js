import { currentSeason, rankedTeams } from "../data/ranking.js";
import { find } from "../lib/dom.js";
import { formatMoney, formatPercent, toneClass } from "../lib/format.js";
import { html, render } from "../lib/html.js";
import { quoteFor, showsPrices } from "../market/quotes.js";
import { market } from "../market/state.js";
import { crest } from "../ui/crest.js";
import { priceChange, priceSpan } from "../ui/prices.js";

// The strip of moving numbers along the top, and the market status in the header.
const PIXELS_PER_SECOND = 45;

const tickerItem = (team, hasPrices) => {
  const numbers = hasPrices
    ? html`${priceSpan(team)}${priceChange(team)}`
    : html`<span>${formatMoney(team.stats.revenue)}</span
        ><span class="change ${toneClass(team.stats.yearGrowth)}"
          >${formatPercent(team.stats.yearGrowth)}</span
        >`;
  return html`<a href="#${team.slug}">${crest(team, "small")}<b>${team.code}</b>${numbers}</a>`;
};

const setPace = () => {
  const width = find("#ticker .ticker-track").scrollWidth / 2;
  if (width) find("#ticker").style.setProperty("--dur", `${Math.round(width / PIXELS_PER_SECOND)}s`);
};

const drawFrame = () => {
  render(
    find("#ticker"),
    html`<div class="ticker-track"></div>
      <span class="ticker-label"></span
      ><button class="ticker-pause" id="ticker-pause" aria-pressed="false" aria-label="Pause the ticker">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path class="pause-shape" d="M5 3v10M11 3v10" stroke="currentColor" stroke-width="2.4" />
          <path class="play-shape" d="M5 3l8 5-8 5z" fill="currentColor" />
        </svg>
      </button>`,
  );
};

export const renderTicker = () => {
  const isFirst = !find("#ticker .ticker-track");
  if (isFirst) drawFrame();
  const hasPrices = showsPrices();
  const shown = rankedTeams.filter((team) => !hasPrices || quoteFor(team));
  const row = shown.map((team) => tickerItem(team, hasPrices));
  find("#ticker .ticker-label").textContent = hasPrices ? "Shares" : "Revenue";
  // The row is there twice, so the loop has no seam. The copy is hidden from screen readers.
  render(
    find("#ticker .ticker-track"),
    html`<div>${row}</div>
      <div aria-hidden="true" inert>${row}</div>`,
  );
  if (isFirst) {
    setPace();
    document.fonts?.ready.then(setPace);
  }
};

const togglePause = (button) => {
  const isPaused = find("#ticker").classList.toggle("off");
  button.setAttribute("aria-pressed", isPaused);
  button.setAttribute("aria-label", isPaused ? "Play the ticker" : "Pause the ticker");
};

export const tickerClicks = { "#ticker-pause": togglePause };

export const renderDataStamp = () => {
  const stamp = find("#season");
  const hasPrices = showsPrices();
  const status = market.isOpen ? "Market open" : "Market closed";
  render(stamp, html`<i></i>${hasPrices ? status : `${currentSeason} season`}`);
  stamp.classList.toggle("closed", hasPrices && !market.isOpen);
};
