import { stakeSizes } from "../games/profile.js";
import { session } from "../games/state.js";
import { find, reducedMotion } from "../lib/dom.js";
import { formatCount } from "../lib/format.js";
import { html, render } from "../lib/html.js";
import { COIN_ICON } from "./icons.js";

// The coin balance in the header, and the position size picker.
const POP = [{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }];

export const renderCoinTag = (isChange = false) => {
  const tag = find("#coins");
  const coins = formatCount(session.profile.coins);
  render(tag, html`${COIN_ICON}<b>${coins}</b>`);
  tag.setAttribute("aria-label", `${coins} coins. Open Play`);
  if (isChange && !reducedMotion.matches) tag.animate(POP, 380);
};

/** Moves the chosen size back into range after the balance or level changes. */
export const fitStake = () => {
  const sizes = stakeSizes();
  if (!sizes.includes(session.stake)) session.stake = sizes[1];
};

export const stakePicker = () =>
  html`<div class="segmented stake-picker" role="group" aria-label="Position size in coins">
    ${stakeSizes().map(
      (size) =>
        html`<button
          data-stake="${size}"
          aria-pressed="${session.stake === size}"
          ${session.profile.coins < size ? "disabled" : ""}
        >
          ${formatCount(size)}
        </button>`,
    )}
  </div>`;
