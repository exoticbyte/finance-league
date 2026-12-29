// ---- One quote ----

import { conferenceBySlug, teams } from "../data/league.js";
import { settleEverything } from "../games/settlement.js";
import { session } from "../games/state.js";
import { find, findAll, reducedMotion } from "../lib/dom.js";
import { isPublicSite } from "../lib/environment.js";
import { formatPercent, formatPrice, plural, toneClass } from "../lib/format.js";
import { html, render } from "../lib/html.js";
import { requestClosingPrices } from "../market/closing-prices.js";
import { clockLabel } from "../market/hours.js";
import { retryQuotes } from "../market/quote-updates.js";
import { latestQuoteTime, pricesUnavailable, quotedTeams, quoteFor } from "../market/quotes.js";
import { market } from "../market/state.js";
import { crest } from "./crest.js";
import { largestOutsidePrices } from "./outside-prices.js";

const quoteText = {
  price: (quote) => formatPrice(quote.price),
  change: (quote) => formatPercent(quote.change, 2),
};

const changeClass = (quote) => `change ${toneClass(quote.change)}`;

// data-quote and data-quote-field let paintQuotes() find these again when a new price arrives.
export const priceSpan = (team) =>
  html`<span data-quote="${team.ticker}" data-quote-field="price">${quoteText.price(quoteFor(team))}</span>`;

export const priceChange = (team) => {
  const quote = quoteFor(team);
  return html`<span class="${changeClass(quote)}" data-quote="${team.ticker}" data-quote-field="change"
    >${quoteText.change(quote)}</span
  >`;
};

/** Where today's price sits between the lowest and highest of the past year. */
const yearRange = (team) => {
  const { price, low, high } = quoteFor(team);
  if (!low || high <= low) return "";
  const position = Math.max(0, Math.min(100, (100 * (price - low)) / (high - low)));
  return html`<span class="year-range" title="Lowest and highest price in the past year"
    ><small>${formatPrice(low)}</small><i><b style="left:${position.toFixed(1)}%"></b></i
    ><small>${formatPrice(high)}</small></span
  >`;
};

export const teamPriceLine = (team) => {
  const quote = quoteFor(team);
  if (!quote) return "";
  return html`<p class="banner-price">
    <span>Share Price</span><b>${priceSpan(team)}</b>${priceChange(team)}<small
      data-quote-time="${team.ticker}"
      >${clockLabel(quote.quotedAt)}</small
    >
  </p>`;
};

export const sharePriceBox = (team) => {
  const quote = quoteFor(team);
  if (!quote) return "";
  const range = yearRange(team);
  return html`<section class="price-box">
    <h2>Share Price</h2>
    <p class="display">${priceSpan(team)}</p>
    ${priceChange(team)}<span class="note" data-quote-time="${team.ticker}"
      >${clockLabel(quote.quotedAt)}</span
    >${range ? html`<span class="note">52-Week Range</span>${range}` : ""}
  </section>`;
};

// ---- When there are no prices ----

const PROBLEMS = {
  needs_reauth: "Twelve Data needs you to sign in again. Reconnect it, then try again.",
  server_not_connected: "Share prices come from Twelve Data. Connect your account, then try again.",
  selection_required: "You have more than one Twelve Data account connected. Choose one, then try again.",
  not_in_manifest: "Share prices are turned off for this page.",
  blocked_by_policy: "Share prices aren’t available on this account.",
  approval_required: "This page needs your OK to look up prices.",
  spent: "The daily price limit has been reached. It resets overnight.",
};

const LOADING = html`<p class="note">Loading prices</p>`;

const priceNotice = () => {
  if (pricesUnavailable()) {
    return isPublicSite ? largestOutsidePrices() : html`<p class="note">Share Prices Are Off</p>`;
  }
  if (["ok", "wait"].includes(market.status)) return "";
  const canRetry = market.status !== "spent";
  return html`<div class="price-message">
    <p>${PROBLEMS[market.status] || "Prices are temporarily unavailable."}</p>
    ${canRetry ? html`<button class="button primary" data-load-prices>Turn on Share Prices</button>` : ""}
  </div>`;
};

export const pricesNeeded = () =>
  priceNotice() ||
  html`<div class="price-message">
    <p>${market.connector ? "Loading quotes" : "Live prices unavailable"}</p>
  </div>`;

// ---- The whole market ----

const marketStatusLine = () => {
  const latest = latestQuoteTime();
  const status = market.isOpen ? html`<i class="live-dot"></i>Market Open` : "Market Closed";
  return html`${status}${latest ? ` · ${clockLabel(latest)}` : ""}`;
};

const priceRow = (team) =>
  html`<li>
    <a href="#${team.slug}"
      >${crest(team)}<span><b>${team.name}</b><small>${team.ticker}</small></span
      ><span class="price">${priceSpan(team)}</span>${priceChange(team)}</a
    >
  </li>`;

const byChange = (a, b) => quoteFor(b).change - quoteFor(a).change;

const MOVERS_EACH_WAY = 3;

const gainersAndLosers = () => {
  const quoted = quotedTeams().sort(byChange);
  if (quoted.length < 2 * MOVERS_EACH_WAY) return priceNotice() || LOADING;
  const list = (title, teamsShown) =>
    html`<div>
      <h3>${title}</h3>
      <ul>
        ${teamsShown.map(priceRow)}
      </ul>
    </div>`;
  return html`<div class="market-list">
      ${list("Gainers", quoted.slice(0, MOVERS_EACH_WAY))}
      ${list("Losers", quoted.slice(-MOVERS_EACH_WAY).reverse())}
    </div>
    ${priceNotice()}`;
};

/** "Market Movers" on Home. */
export const marketBand = () => {
  if (pricesUnavailable()) {
    if (!isPublicSite) return "";
    return html`<section class="market-section">
      <div class="section-header"><h2 class="display">Market Movers</h2></div>
      ${largestOutsidePrices()}
    </section>`;
  }
  if (!market.connector && quotedTeams().length < 2 * MOVERS_EACH_WAY) return "";
  return html`<section class="market-section">
    <div class="section-header">
      <h2 class="display">Market Movers</h2>
      <a href="#standings" data-open-prices>All Prices</a>
    </div>
    <p class="note price-status">${marketStatusLine()}</p>
    <div id="market-list">${gainersAndLosers()}</div>
  </section>`;
};

const priceTableRow = (team) =>
  html`<tr data-go="${team.slug}">
    <td class="team-column">
      <a href="#${team.slug}"
        >${crest(team)}<span>${team.name}<small>${team.ticker}</small></span></a
      >
    </td>
    <td class="price-column">${priceSpan(team)}</td>
    <td class="price-column">${priceChange(team)}</td>
    <td class="range-column">${yearRange(team)}</td>
  </tr>`;

/** Every quote in a conference, or in the league when none is given. */
export const pricesTable = (conference) => {
  const members = conference ? conference.teams : teams;
  const quoted = members.filter(quoteFor).sort(byChange);
  const status = html`<p class="note price-status">${marketStatusLine()}</p>`;
  if (!quoted.length) return html`${status}${LOADING}${priceNotice()}`;
  const missing = members.filter((team) => team.ticker && !team.soldTo && !quoteFor(team)).length;
  return html`${status}
    <div class="scroll-sideways">
      <table class="data-table price-table">
        <thead>
          <tr>
            <th class="team-column">Team</th>
            <th class="price-column">Share Price</th>
            <th class="price-column">Today</th>
            <th class="range-column">Past Year, Low to High</th>
          </tr>
        </thead>
        <tbody>
          ${quoted.map(priceTableRow)}
        </tbody>
      </table>
    </div>
    ${missing ? html`<p class="note">${plural(missing, "team")} still loading or without a price.</p>` : ""}
    ${priceNotice()}`;
};

// ---- Closing prices, for the games ----

/** Shown on game pages when the closing prices a game needs didn't load. */
export const closingPricesNotice = () => {
  const { closingPricesError } = market;
  const isWaiting =
    session.profile.five || session.profile.calls.some((call) => !call.done && call.k === "px");
  if (!closingPricesError || !isWaiting) return "";
  const needsApproval = closingPricesError === "approval_required";
  return html`<div class="price-message">
    <p>
      ${needsApproval ? "Closing prices need your approval" : "Closing prices didn’t load. Your balance is unaffected."}
    </p>
    <button class="button primary" data-load-closes>Try Again</button>
  </div>`;
};

// ---- Updating prices in place ----

const flash = (element, isUp) =>
  element.animate(
    [{ backgroundColor: isUp ? "#2fe48b66" : "#ff5a6c66" }, { backgroundColor: "transparent" }],
    1200,
  );

const paintQuote = ([team, previous]) => {
  const quote = quoteFor(team);
  const ticker = CSS.escape(team.ticker);
  for (const element of findAll(`[data-quote="${ticker}"]`)) {
    const field = element.dataset.quoteField;
    const text = quoteText[field](quote);
    if (element.textContent === text) continue;
    element.textContent = text;
    if (field === "change") element.className = changeClass(quote);
    if (previous && !reducedMotion.matches) flash(element, quote.price >= previous.price);
  }
  for (const element of findAll(`[data-quote-time="${ticker}"]`)) {
    element.textContent = clockLabel(quote.quotedAt);
  }
};

export const paintQuotes = (changed) => changed.forEach(paintQuote);

/** Redraws the market sections, except one the visitor is using. */
export const renderQuoteSections = () => {
  const isInUse = (element) => element.matches(":hover, :focus-within");
  for (const line of findAll(".price-status")) render(line, marketStatusLine());
  const movers = find("#market-list");
  if (movers && !isInUse(movers)) render(movers, gainersAndLosers());
  const table = find("#today");
  if (table && !isInUse(table)) render(table, pricesTable(conferenceBySlug(table.dataset.conference)));
};

export const priceClicks = {
  "[data-load-prices]": retryQuotes,
  "[data-load-closes]": async (button) => {
    button.disabled = true;
    button.textContent = "Trying";
    if (await requestClosingPrices(true)) settleEverything();
  },
};
