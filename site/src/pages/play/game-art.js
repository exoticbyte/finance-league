import { teamBySlug } from "../../data/league.js";
import { upcomingReports } from "../../data/schedule.js";
import { FIVE_SPOTS } from "../../games/rules.js";
import { session } from "../../games/state.js";
import { html } from "../../lib/html.js";
import { crest } from "../../ui/crest.js";

// Drawings on the game cards.
/** Where the five spots stand on the court. */
const COURT = [
  [58, 102],
  [109, 58],
  [160, 38],
  [211, 58],
  [262, 102],
];

const courtSpot = (team, [x, y]) => {
  if (!team) {
    return html`<rect x="${x - 18}" y="${y - 18}" width="36" height="36" rx="6" class="empty-spot" />
      <path d="M${x} ${y - 7}v14M${x - 7} ${y}h14" class="plus" />`;
  }
  const { fill, ink } = team.palette;
  const isLong = team.code.length > 3;
  return html`<g transform="translate(${x - 19} ${y - 19})">
    <rect width="38" height="38" rx="6" fill="${fill}" />
    <text
      x="19"
      y="${isLong ? 23 : 24}"
      text-anchor="middle"
      fill="${ink}"
      class="dot-code"
      font-size="${isLong ? 11 : 14}"
      >${team.code}</text
    >
  </g>`;
};

export const GAME_ART = {
  gameday: () => {
    const reports = upcomingReports();
    return html`<span class="art-crests"
      >${reports.slice(0, 4).map((report) => crest(teamBySlug(report.team), "small"))}</span
    >`;
  },
  five: () => {
    const picks = session.profile.five?.p || session.profile.draft;
    return html`<svg viewBox="0 0 320 150" aria-hidden="true">
      <path class="court-lines" d="M20 150a140 128 0 01280 0M110 150a50 46 0 01100 0" />
      ${FIVE_SPOTS.map(([spot], index) => courtSpot(teamBySlug(picks[spot]), COURT[index]))}
    </svg>`;
  },
  calls: () =>
    html`<svg viewBox="0 0 320 150" aria-hidden="true">
      <path class="lane" d="M20 96L58 84l30 14 32-34 34 18 30-10 26 12" />
      <path class="art-horizon" d="M20 84H300" />
      <circle cx="210" cy="84" r="5" class="art-point" />
      <path class="art-rise" d="M210 84L292 34M272 34h20v20" />
      <path class="art-fall" d="M210 84l82 46M272 130h20v-20" />
    </svg>`,
  rankings: () =>
    html`<svg viewBox="0 0 320 150" aria-hidden="true">
      <g class="podium">
        <path d="M50 150V88h70v62z" />
        <path class="art-gold" d="M125 150V52h70v98z" />
        <path d="M200 150v-44h70v44z" />
      </g>
      <g class="art-names">
        <text x="85" y="124">2</text>
        <text x="160" y="104">1</text>
        <text x="235" y="138">3</text>
      </g>
      <path
        class="cup"
        d="M148 10h24v12a12 12 0 01-24 0zM148 14h-8a9 9 0 009 9M172 14h8a9 9 0 01-9 9M160 34v8M150 44h20"
      />
    </svg>`,
};
