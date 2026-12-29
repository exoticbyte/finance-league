import { teamBySlug } from "../data/league.js";
import { session } from "../games/state.js";
import { find, scrollBehavior } from "../lib/dom.js";
import { html, render } from "../lib/html.js";
import { mainAction } from "../pages/team/actions.js";
import { STAR_ICON } from "../ui/icons.js";
import { teamIdentity } from "../ui/team-identity.js";
import { ui } from "./state.js";

// The slim bar that replaces a team's banner once you scroll past it.
const bar = document.createElement("div");
bar.id = "sticky-bar";

const updateStickyBar = () => {
  const banner = find("#main .hero");
  const isPast = !!ui.openTeam && !!banner && banner.getBoundingClientRect().bottom < 70;
  if (document.body.classList.contains("bar-shown") === isPast) return;
  document.body.classList.toggle("bar-shown", isPast);
  bar.inert = !isPast;
};

export const renderStickyBar = () => {
  const team = teamBySlug(ui.openTeam);
  render(
    bar,
    team
      ? html`<button class="bar-identity" data-back-to-top aria-label="Back to the top of ${team.name}">
            ${teamIdentity(team)}</button
          ><button
            class="star"
            data-follow="${team.slug}"
            aria-pressed="${session.followed.has(team.slug)}"
            aria-label="Follow ${team.name}"
          >
            ${STAR_ICON}</button
          ><button class="star" data-open-search aria-label="Search">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="2" />
              <path d="M13.5 13.5L18 18" stroke="currentColor" stroke-width="2" />
            </svg></button
          ><span class="bar-actions">${mainAction(team)}</span>`
      : "",
  );
  updateStickyBar();
};

export const stickyBarClicks = {
  "[data-back-to-top]": () => scrollTo({ top: 0, behavior: scrollBehavior() }),
};

export const addStickyBar = () => {
  bar.inert = true;
  document.body.append(bar);
  addEventListener("scroll", updateStickyBar, { passive: true });
  addEventListener("resize", updateStickyBar);
};
