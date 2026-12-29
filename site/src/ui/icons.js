import { find } from "../lib/dom.js";
import { html, markupOf } from "../lib/html.js";

export const FLAG_ICON = html`<svg class="flag" viewBox="0 0 30 26" aria-hidden="true">
  <path d="M3 2v23" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
  <path d="M7 4l21-3-5 7 5 6-21 4z" fill="currentColor" />
</svg>`;

export const conferenceIcon = ({ icon }) =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}" /></svg>`;

export const STAR_ICON = html`<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />
</svg>`;

export const OUT_ICON = html`<svg class="outside-icon" viewBox="0 0 12 12" aria-hidden="true">
  <path d="M4 2.5h5.5V8M9.5 2.5L2.5 9.5" fill="none" stroke="currentColor" stroke-width="1.5" />
</svg>`;

export const TROPHY_PATHS = {
  cup: "M14 6h20v12a10 10 0 01-20 0zM14 10H6a8 8 0 008 8M34 10h8a8 8 0 01-8 8M24 28v8M15 42h18M18 36h12",
  medal: "M16 4l8 14 8-14M24 18a11 11 0 100 22 11 11 0 000-22zM24 24v10",
  flag: "M12 44V5M12 8c10-6 16 6 26 0v18c-10 6-16-6-26 0",
};

export const CHEVRON_ICON = html`<svg class="chevron" viewBox="0 0 12 12" aria-hidden="true">
  <path
    d="M2.5 4.5L6 8l3.5-3.5"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>`;

const moveMark = (className, path) =>
  html`<span class="move-mark ${className}" aria-hidden="true"
    ><svg viewBox="0 0 24 24">
      <path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" /></svg
  ></span>`;

/** Stands in for a team in a move row. kind is "in", "out" or "up"; name is a place outside the league. */
export const moveIcon = (kind, name = "") => {
  if (kind === "out") return moveMark("leaving", "M10 4H5v16h5M14 8l4 4-4 4M18 12H9");
  if (kind === "up") return moveMark("promoted", "M6 13l6-6 6 6M6 19l6-6 6 6");
  if (name) return html`<span class="move-mark" aria-hidden="true">${name}</span>`;
  return moveMark("arriving", "M14 4h5v16h-5M10 8l4 4-4 4M14 12H4");
};

export const ARROW_ICON = html`<svg class="arrow-icon" viewBox="0 0 24 12" aria-hidden="true">
  <path d="M0 6h21M16 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" />
</svg>`;

export const COIN_ICON = html`<svg class="coin-icon" viewBox="0 0 20 20" aria-hidden="true">
  <circle cx="10" cy="10" r="9.5" fill="#f4bd45" />
  <circle cx="10" cy="10" r="7" fill="none" stroke="#7a5200" stroke-opacity=".45" />
  <path
    d="M7 14.5V6.3l6.6-1.3-1.3 2.5 1.3 1.7L7 10.7"
    fill="none"
    stroke="#5a3c00"
    stroke-width="1.5"
    stroke-linejoin="round"
  />
</svg>`;

export const CHECK_ICON = html`<svg class="done" viewBox="0 0 20 20" aria-hidden="true">
  <path d="M4 10l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2.2" />
</svg>`;

export const pathIcon = (path) =>
  html`<span class="conference-icon"
    ><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" /></svg
  ></span>`;

export const COMMAND_ICONS = {
  page: "M5 4h14v16H5zM9 9h6M9 13h6",
  vs: "M4 7h11l-3-3M20 17H9l3 3",
  screen: "M4 6h16l-6 7v6l-4-2v-4z",
  up: "M4 17L10 11l4 3 6-8M15 6h5v5",
  dn: "M4 7l6 6 4-3 6 8M15 18h5v-5",
};

export const BRAND_MARK = markupOf(find(".logo svg"));
