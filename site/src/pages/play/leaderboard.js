import { levelName, myCard } from "../../games/profile.js";
import { session } from "../../games/state.js";
import { formatCount, plural } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { clubShield } from "../../ui/club-crest.js";
import { emptyBox } from "../../ui/controls.js";

// The leaderboard: career profit across every game.
const rows = () => {
  const others = session.rivals.filter((club) => club.id !== session.userId);
  const mine = session.profile.m ? [{ ...myCard(), isMe: true }] : [];
  return [...others, ...mine].sort((a, b) => b.won - a.won);
};

/** The visitor's place, or 0 when not ranked. */
export const myPlace = () => rows().findIndex((club) => club.isMe) + 1;

const summary = (club) =>
  [
    levelName(club.won),
    club.calls && `${Math.round((100 * club.ok) / club.calls)}% win rate on ${plural(club.calls, "trade")}`,
    club.firsts && `${plural(club.firsts, "week")} won`,
  ]
    .filter(Boolean)
    .join(", ");

const clubRow = (club, index) =>
  html`<li ${club.isMe ? html`class="own-club"` : ""}>
    <span class="display">${index + 1}</span>${clubShield(club.n, club.c, club.s, club.e)}<span
      class="club-column"
      ><b>${club.n}</b><small>${summary(club)}</small></span
    ><b class="score-column">${formatCount(club.won)}</b><em></em>
  </li>`;

export const leaderboard = () => {
  const clubs = rows();
  return html`<p class="tags leader-tags"><span>Career Profit</span><span>All Games Combined</span></p>
    ${session.profile.m ? "" : html`<button class="button primary" data-join>Sign Up</button>`}
    ${
      clubs.length
        ? html`<ol class="club-table">
            ${clubs.map(clubRow)}
          </ol>`
        : emptyBox("No players ranked")
    }`;
};
