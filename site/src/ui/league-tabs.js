import { html } from "../lib/html.js";
import { currentMark } from "./controls.js";

const TABS = [
  ["standings", "Standings"],
  ["playoffs", "Playoffs"],
  ["compare", "Head to Head"],
];

/** The tabs shared by the three league pages. */
export const leagueTabs = (open) =>
  html`<nav class="league-tabs" aria-label="League">
    ${TABS.map(([page, name]) => html`<a href="#${page}" ${currentMark(page === open)}>${name}</a>`)}
  </nav>`;
