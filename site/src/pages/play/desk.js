// The Trading Desk: go long or short into the close, or call the next revenue report.
// ---- Positions ----

import { ui } from "../../app/state.js";
import { conferences, divisionColor, teamBySlug } from "../../data/league.js";
import { picksLocked } from "../../data/schedule.js";
import {
  callFor,
  callProfit,
  callSide,
  canCancel,
  cancelCall,
  earningsOdds,
  nextCloseDay,
  openCalls,
  placeCall,
  settledCalls,
  shortDay,
  thesisOpen,
} from "../../games/calls.js";
import { callRecord, stakeSizes } from "../../games/profile.js";
import { session } from "../../games/state.js";
import { find } from "../../lib/dom.js";
import {
  capitalize,
  formatCount,
  formatMoney,
  formatPrice,
  formatQuarter,
  signedCount,
  toneClass,
} from "../../lib/format.js";
import { html, listOr } from "../../lib/html.js";
import { navigate } from "../../lib/navigation.js";
import { page } from "../../lib/page.js";
import { requestClosingPrices } from "../../market/closing-prices.js";
import { closingMinute } from "../../market/hours.js";
import { refreshQuotes } from "../../market/quote-updates.js";
import { isQuoteFresh, pricesUnavailable, quotedTeams, quoteFor } from "../../market/quotes.js";
import { fitStake, stakePicker } from "../../ui/coins.js";
import { segmentedControl } from "../../ui/controls.js";
import { crest } from "../../ui/crest.js";
import { conferenceIcon } from "../../ui/icons.js";
import { closingPricesNotice, priceChange, pricesNeeded, priceSpan } from "../../ui/prices.js";

export const thesisRow = (call) => {
  const canEdit = thesisOpen(call);
  if (call.why) {
    return html`<p class="thesis">
      ${call.tag ? html`<b>${call.tag}</b>` : ""}${call.why}${canEdit ? html` <button class="text-button" data-write-thesis="${call.id}">Edit</button>` : ""}
    </p>`;
  }
  return canEdit
    ? html`<button class="text-button add-thesis" data-write-thesis="${call.id}">Add Thesis</button>`
    : "";
};

const priceCallTerms = (call, team) => {
  if (call.done) return `from ${formatPrice(call.line)}, closed at ${formatPrice(call.end)}`;
  const now = quoteFor(team) ? html`now ${priceSpan(team)}, ` : "";
  return html`from ${formatPrice(call.line)}, ${now}closes ${shortDay(call.due)}`;
};

const earningsCallTerms = (call, team) => {
  const index = team.quarters.findIndex(({ end }) => end === call.after);
  const line = index >= 0 ? formatMoney(team.quarters[index].revenue) : formatQuarter(call.after, true);
  return `${line}, ${call.done ? `reported ${formatMoney(call.end)}` : "on the next report"}`;
};

const callAmount = (call) => {
  if (!call.done) {
    return html`<b>${formatCount(call.stake)}</b
      ><small>to win ${formatCount(call.stake * (call.x - 1))}</small>`;
  }
  const profit = callProfit(call);
  const result = call.push ? "Push" : call.ok ? "Win" : "Loss";
  return html`<b class="${toneClass(profit)}">${profit ? signedCount(profit) : "0"}</b
    ><small>${result}</small>`;
};

export const callRow = (call) => {
  const team = teamBySlug(call.t);
  const isPrice = call.k === "px";
  const isUp = call.dir === "W";
  const side = isPrice ? callSide(call) : isUp ? "Over" : "Under";
  return html`<li>
    ${crest(team)}<span
      ><b><a href="#${team.slug}">${team.name}</a></b
      ><small
        ><i class="call-side ${isUp ? "go-long" : "go-short"}">${side}</i
        >${isPrice ? priceCallTerms(call, team) : earningsCallTerms(call, team)}</small
      ></span
    ><span class="call-amount">${callAmount(call)}</span>${
      canCancel(call)
        ? html`<button
            class="mini-button"
            data-cancel-call="${call.id}"
            aria-label="Cancel your position in ${team.name}"
          >
            Cancel
          </button>`
        : html`<span></span>`
    }${thesisRow(call)}
  </li>`;
};

const deskSummary = () => {
  const record = callRecord();
  const atRisk = openCalls().reduce((sum, call) => sum + call.stake, 0) + (session.profile.five?.stake || 0);
  const profit = settledCalls().reduce((sum, call) => sum + callProfit(call), 0);
  const cells = [
    [formatCount(session.profile.coins), "Buying Power"],
    [formatCount(atRisk), "At Risk"],
    [record.n ? html`<i class="${toneClass(profit)}">${signedCount(profit)}</i>` : "–", "Realized P&L"],
    [record.n ? `${Math.round((100 * record.ok) / record.n)}%` : "–", "Win Rate"],
    [formatCount(stakeSizes().at(-1)), "Position Limit"],
  ];
  return html`<dl class="stats desk-numbers">
    ${cells.map(
      ([value, label]) =>
        html`<div>
          <dd class="display">${value}</dd>
          <dt>${label}</dt>
        </div>`,
    )}
  </dl>`;
};

// ---- What can be traded ----

const SIDES = {
  px: { W: "Long", L: "Short" },
  rev: { W: "Over", L: "Under" },
};

const recentForm = (team) => {
  const spoken = team.stats.form.map((result) => (result === "W" ? "win" : "loss")).join(", ");
  return html`<span class="trade-form" aria-label="Last five quarters: ${spoken}"
    >${team.stats.form.map((result) => html`<i class="${result}">${result}</i>`)}</span
  >`;
};

const tradeButtons = (team) => {
  const odds = ui.callKind === "px" ? { W: 2, L: 2 } : earningsOdds(team);
  const button = (direction, className) =>
    html`<button
      class="${className}"
      data-call="${team.slug}"
      data-direction="${direction}"
      ${session.profile.coins < session.stake ? "disabled" : ""}
    >
      ${SIDES[ui.callKind][direction]}<small>${odds[direction]}x</small>
    </button>`;
  return html`<span class="trade-buttons" role="group" aria-label="Trade ${team.name}"
    >${button("W", "go-long")}${button("L", "go-short")}</span
  >`;
};

const tradeState = (team) => {
  const call = callFor(team, ui.callKind);
  if (call) {
    return html`<span class="trade-state"
      ><b>${SIDES[call.k][call.dir]}, ${formatCount(call.stake)}</b
      >${canCancel(call) ? html`<button class="text-button" data-cancel-call="${call.id}">Cancel</button>` : ""}</span
    >`;
  }
  if (ui.callKind === "rev" && picksLocked(team)) {
    return html`<span class="trade-state"><small>Locked</small></span>`;
  }
  if (ui.callKind === "px" && !isQuoteFresh(team)) {
    return html`<span class="trade-state"><small>Loading quote</small></span>`;
  }
  return tradeButtons(team);
};

const tradeRow = (team) => {
  const isPrice = ui.callKind === "px";
  return html`<li>
    ${crest(team)}<span class="trade-name"
      ><a href="#${team.slug}"><b>${team.name}</b></a
      ><small>${isPrice ? priceSpan(team) : `Prior Quarter ${formatMoney(team.stats.revenue)}`}</small></span
    >${isPrice ? priceChange(team) : recentForm(team)}${tradeState(team)}
  </li>`;
};

const tradeList = (playable, open) => {
  const teams = open.ranked.filter((team) => (ui.callKind === "px" ? quoteFor(team) : !team.soldTo));
  return html`<div class="desk-conferences" role="group" aria-label="Conference">
      ${playable.map(
        (conference) =>
          html`<button
            data-desk-conference="${conference.slug}"
            style="${divisionColor(conference.division)}"
            aria-pressed="${conference === open}"
          >
            ${conferenceIcon(conference)}${conference.name}
          </button>`,
      )}
    </div>
    <ul class="trade-list">
      ${listOr(teams.map(tradeRow), html`<li class="none">No quotes available</li>`)}
    </ul>`;
};

/** When a price call made now settles, and what it pays. */
export const closingTerms = () => {
  const day = nextCloseDay();
  const bell = closingMinute(day) < 960 ? "1:00 PM ET" : "4:00 PM ET";
  return [`Closes ${capitalize(shortDay(day))}, ${bell}`, "Pays 2x"];
};

const terms = () =>
  ui.callKind === "rev" ? ["Over or Under Prior Quarter Revenue", "Settles at Next Report"] : closingTerms();

const callList = (title, calls) =>
  html`<section>
    <h2 class="heading">${title}</h2>
    ${
      calls.length
        ? html`<ul class="call-list">
            ${calls.map(callRow)}
          </ul>`
        : html`<p class="note">None</p>`
    }
  </section>`;

export const tradingDesk = () => {
  fitStake();
  if (pricesUnavailable()) ui.callKind = "rev";
  const playable = conferences.filter((conference) => conference.ranked.length);
  const open = playable.find((conference) => conference.slug === ui.deskConference) || playable[0];
  const canTrade = ui.callKind === "rev" || quotedTeams().length > 0;
  const record = callRecord();
  return html`${deskSummary()}
    <div class="desk-top">
      ${
        pricesUnavailable()
          ? ""
          : segmentedControl(
              "call-kind",
              ui.callKind,
              [
                ["px", "Share Price"],
                ["rev", "Earnings"],
              ],
              "What to trade",
            )
      }
      <div class="stake"><span>Position Size</span>${stakePicker()}</div>
    </div>
    <p class="tags">${terms().map((term) => html`<span>${term}</span>`)}</p>
    ${ui.callKind === "px" ? closingPricesNotice() : ""}
    ${canTrade ? tradeList(playable, open) : pricesNeeded()}
    <div class="call-slip">
      ${callList("Open Positions", openCalls())}
      ${callList(
        html`Closed Trades${record.n ? html`<span>${record.ok}–${record.n - record.ok}</span>` : ""}`,
        settledCalls().slice(0, 12),
      )}
    </div>`;
};

/** Opens the desk with one team in view. */
export const openDesk = (team, kind) => {
  ui.callKind = kind;
  ui.deskConference = team.conference;
  navigate("#play-calls");
  setTimeout(() => {
    const row = find(`[data-call="${team.slug}"]`)?.closest("li");
    row?.scrollIntoView({ block: "center" });
    row?.classList.add("ping");
  }, 460); // after the page change has finished
};

// ---- Clicks ----

const pickConference = (button) => {
  const scrolled = find(".desk-conferences").scrollLeft;
  ui.deskConference = button.dataset.deskConference;
  page.redraw(`[data-desk-conference="${ui.deskConference}"]`);
  const row = find(".desk-conferences");
  if (row) row.scrollLeft = scrolled;
  refreshQuotes();
};

const trade = (button) => {
  const { call: slug, direction, kind = ui.callKind } = button.dataset;
  placeCall(teamBySlug(slug), kind, direction);
  if (kind === "px") requestClosingPrices();
  page.redraw();
  find(`.trade-list a[href="#${slug}"]`)?.focus({ preventScroll: true });
};

export const deskClicks = {
  "[data-stake]": (button) => {
    session.stake = Number(button.dataset.stake);
    page.redraw(`[data-stake="${session.stake}"]`);
  },
  "[data-call-kind]": (button) => {
    ui.callKind = button.dataset.callKind;
    page.redraw(`[data-call-kind="${ui.callKind}"]`);
    refreshQuotes();
  },
  "[data-desk-conference]": pickConference,
  "[data-call]": trade,
  "[data-cancel-call]": (button) => {
    cancelCall(button.dataset.cancelCall);
    page.redraw();
  },
  "[data-open-desk]": (button) => openDesk(teamBySlug(button.dataset.openDesk), "rev"),
};
