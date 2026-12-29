import { levelIndex } from "../games/profile.js";
import { LEVELS, STAKE_SIZES } from "../games/rules.js";
import { find } from "../lib/dom.js";
import { formatCount } from "../lib/format.js";
import { html, render } from "../lib/html.js";
import { clubCrest } from "./club-crest.js";
import { COIN_ICON } from "./icons.js";

// Short messages in the corner, and the promotion card.
const VISIBLE_FOR = 5200;
let hideTimer = 0;

/** Shows a message. Pass { coins, text } when coins changed hands. */
export const notify = (message, tone = "good") => {
  const box = find("#toast");
  box.className = tone;
  render(box, message.coins ? html`${COIN_ICON}<b>${message.coins}</b> ${message.text}` : message);
  box.hidden = false;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => (box.hidden = true), VISIBLE_FOR);
};

export const showPromotion = () => {
  const level = levelIndex();
  const title = LEVELS[level][0];
  const limit = formatCount(STAKE_SIZES[level].at(-1));
  if (find("dialog[open]")) {
    notify(html`<b>Promoted to ${title}.</b> Your position limit is now ${limit}.`);
    return;
  }
  render(
    find("#promo-body"),
    html`${clubCrest()}
      <p>Promoted</p>
      <h2 class="display" id="promo-title">${title}</h2>
      <p class="promotion-note">Position Limit ${limit}</p>
      <button class="button primary" data-close>Continue</button>`,
  );
  find("#promo").showModal();
};
