import { currentSeason } from "../data/ranking.js";
import { session } from "../games/state.js";
import { formatPercent, formatQuarter } from "../lib/format.js";
import { html } from "../lib/html.js";
import { OUT_ICON, STAR_ICON } from "./icons.js";

// Small pieces used on many pages.
/** For a list of links or tabs: marks the one that's open. */
export const currentMark = (isCurrent) => (isCurrent ? html`aria-current="page"` : "");

export const followButton = (team) =>
  html`<button
    class="star"
    data-follow="${team.slug}"
    aria-pressed="${session.followed.has(team.slug)}"
    aria-label="Follow ${team.name}"
  >
    ${STAR_ICON}
  </button>`;

export const linkButton = (address, name) =>
  html`<a class="link-button" href="${address}" target="_blank" rel="noopener">${name}${OUT_ICON}</a>`;

/** A row of buttons where one is chosen. options: [[value, name], ...] */
export const segmentedControl = (attribute, chosen, options, label) =>
  html`<div class="segmented" role="group" aria-label="${label}">
    ${options.map(
      ([value, name]) =>
        html`<button type="button" data-${attribute}="${value}" aria-pressed="${chosen === value}">
          ${name}
        </button>`,
    )}
  </div>`;

/** A row of numbers with a label under each: [[value, label, tone], ...] */
export const statList = (cells, className = "") =>
  html`<dl ${className ? html`class="${className}"` : ""}>
    ${cells.map(
      ([value, label, tone = ""]) =>
        html`<div>
          <dd class="display ${tone}">${value}</dd>
          <dt>${label}</dt>
        </div>`,
    )}
  </dl>`;

/** Shown where a list would be, when there is nothing in it yet. */
export const emptyBox = (text, link = "") =>
  html`<div class="empty-box">
    <p>${text}</p>
    ${link}
  </div>`;

// ---- About a team's numbers ----

const ADJUSTMENT_NAMES = { deal: "Deal", "one-time": "One-Time", investment: "Investments" };

const adjustmentNote = ({ kind, leftOut }) =>
  kind === "deal"
    ? `Growth from buying ${leftOut} doesn’t count`
    : `${leftOut} ${leftOut.endsWith("s") ? "don’t" : "doesn’t"} count`;

/** A tag on teams whose growth isn't counted as reported. */
export const adjustmentTag = (team) => {
  const adjustment = team.stats?.adjustment;
  if (!adjustment) return "";
  return html` <span class="adjusted-tag" title="${adjustmentNote(adjustment)}"
    >${ADJUSTMENT_NAMES[adjustment.kind]}</span
  >`;
};

/** Counted growth, or "Level" when nobody has published a figure that can be used. */
export const countedLabel = ({ stats }) =>
  stats.countedGrowth === null ? "Level" : formatPercent(stats.countedGrowth);

/** The quarter of a figure, shown only when it's older than everyone else's. */
export const lateMark = ({ stats }) =>
  formatQuarter(stats.quarterEnd) === currentSeason
    ? ""
    : html`<small class="late-quarter">${formatQuarter(stats.quarterEnd, true)}</small>`;

/** Wins and losses in the last five quarters, spoken for screen readers. */
const recentForm = ({ stats }) => stats.form.map((result) => (result === "W" ? "win" : "loss")).join(", ");

export const formDots = (team) =>
  html`<span class="recent-form" role="img" aria-label="Last five quarters, oldest first: ${recentForm(team)}"
    >${team.stats.form.map((result) => html`<i class="result-letter ${result}">${result}</i>`)}</span
  >`;
