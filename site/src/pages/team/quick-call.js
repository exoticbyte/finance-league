import { callFor, openCalls } from "../../games/calls.js";
import { session } from "../../games/state.js";
import { formatCount } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { isQuoteFresh, quoteFor } from "../../market/quotes.js";
import { fitStake, stakePicker } from "../../ui/coins.js";
import { callRow, closingTerms } from "../play/desk.js";
import { canCall } from "./actions.js";

// Quick Call: a position on the next closing price, taken without leaving the team page.
const openPosition = (call) =>
  html`<section class="quick-call">
    <h2>Your Position</h2>
    <ul class="call-list">
      ${callRow(call)}
    </ul>
  </section>`;

const orderTicket = (team, price) => {
  const shares = session.stake / price;
  const isDisabled = !isQuoteFresh(team) || session.profile.coins < session.stake;
  const button = (direction, name) =>
    html`<button
      class="button"
      data-call="${team.slug}"
      data-kind="px"
      data-direction="${direction}"
      ${isDisabled ? "disabled" : ""}
    >
      ${name}
    </button>`;
  return html`<section class="quick-call">
    <h2>Trade ${team.ticker}</h2>
    ${stakePicker()}
    <p class="quick-call-sum">
      <b class="display">${formatCount(session.stake)}</b> Coins<i>=</i
      ><b class="display">${shares.toFixed(shares < 1 ? 4 : 2)}</b> ${team.ticker} Shares
    </p>
    <div class="quick-call-buttons">${button("W", "Long")}${button("L", "Short")}</div>
    <p class="tags">${closingTerms().map((term) => html`<span>${term}</span>`)}</p>
  </section>`;
};

export const quickCall = (team) => {
  const quote = quoteFor(team);
  if (!quote || !canCall(team)) return "";
  const call = callFor(team, "px") || openCalls().find((other) => other.t === team.slug && other.k === "px");
  if (call) return openPosition(call);
  fitStake();
  return orderTicket(team, quote.price);
};
