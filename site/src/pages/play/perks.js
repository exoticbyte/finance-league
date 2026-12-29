import { accountService } from "../../accounts/service.js";
import { DAILY_PAY, SIGNING_BONUS, STAKE_SIZES, STARTING_COINS, STREAK_BONUS } from "../../games/rules.js";
import { session } from "../../games/state.js";
import { isPublicSite } from "../../lib/environment.js";
import { formatCount } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { pricesUnavailable } from "../../market/quotes.js";

// What a guest gets, and what a profile adds.
const limitAt = (level) => formatCount(STAKE_SIZES.at(level).at(-1));

const perks = () => {
  const hasPrices = !pricesUnavailable() || !!session.profile.five;
  return [
    ["Standings, News and Search", true, true],
    ["Companies Viewed", false, true],
    [hasPrices ? "Trading and Fantasy Five" : "Trading", true, true],
    ["Starting Coins", formatCount(STARTING_COINS), formatCount(STARTING_COINS + SIGNING_BONUS)],
    ["Daily Bonus", DAILY_PAY, `Up to ${DAILY_PAY + 5 * STREAK_BONUS}`],
    ["Position Limit", limitAt(0), `Up to ${limitAt(-1)}`],
    ["Levels and Awards", false, true],
    ["Performance Reporting", false, true],
    ...(isPublicSite ? [] : [["Leaderboard", false, true]]),
    ...(isPublicSite && !accountService ? [] : [["Saved on Every Device", false, true]]),
  ];
};

const perkCell = (value) => {
  if (value === true) {
    return html`<svg viewBox="0 0 20 20" class="done"><path d="M4 10.5l4 4 8-9" /></svg
      ><span class="visually-hidden">Yes</span>`;
  }
  if (value === false) {
    return html`<svg viewBox="0 0 20 20"><path d="M5 10h10" /></svg><span class="visually-hidden">No</span>`;
  }
  return value;
};

export const perkTable = () =>
  html`<table class="perks">
    <thead>
      <tr>
        <td></td>
        <th scope="col">Guest</th>
        <th scope="col">Member</th>
      </tr>
    </thead>
    <tbody>
      ${perks().map(
        ([name, guest, member]) =>
          html`<tr>
            <th scope="row">${name}</th>
            <td>${perkCell(guest)}</td>
            <td>${perkCell(member)}</td>
          </tr>`,
      )}
    </tbody>
  </table>`;
