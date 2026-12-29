import { ui } from "../../app/state.js";
import { mainRival } from "../../data/head-to-head.js";
import { teamBySlug } from "../../data/league.js";
import { nextReport } from "../../data/schedule.js";
import { find } from "../../lib/dom.js";
import { html } from "../../lib/html.js";
import { navigate } from "../../lib/navigation.js";
import { openDesk } from "../play/desk.js";
import { openTab } from "./open-tab.js";
import { copySnapshot } from "./snapshot.js";

// The main button on a team's page, and the way from a team to its earnings pick.
export const canCall = (team) => !!team.stats && !team.soldTo;

/** Ranked teams can be compared. Private firms have no figures, so theirs leads to open jobs. */
export const mainAction = (team) =>
  team.stats
    ? html`<a class="button primary" href="#compare-${team.slug}--${mainRival(team).slug}">Compare</a>`
    : html`<button class="button primary" data-open-jobs>View Jobs</button>`;

const PAGE_CHANGE = 460; // long enough for the new page to be in place

const pickEarnings = (team) => {
  if (!nextReport(team)) {
    openDesk(team, "rev");
    return;
  }
  navigate("#play-gameday");
  setTimeout(() => {
    const row = find(`.game-day [data-report="${team.slug}"]`);
    row?.scrollIntoView({ block: "center" });
    row?.classList.add("ping");
  }, PAGE_CHANGE);
};

export const actionClicks = {
  "[data-copy-snapshot]": (button) => copySnapshot(button, teamBySlug(ui.openTeam)),
  "[data-open-jobs]": () => openTab(teamBySlug(ui.openTeam), "jobs"),
  "[data-pick-earnings]": (button) => pickEarnings(teamBySlug(button.dataset.pickEarnings)),
};
