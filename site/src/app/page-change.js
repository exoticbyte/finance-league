import { teamBySlug } from "../data/league.js";
import { find, findAll, reducedMotion } from "../lib/dom.js";
import { currentRoute } from "../lib/navigation.js";
import { showPage } from "./router.js";
import { ui } from "./state.js";

// Moving between pages. Where the browser can, the crest you tapped grows into the new page's banner.
const HEADER_HEIGHT = 90;
let tappedCrest = null;

/** Remembers which crest a link was opened from. */
export const noteTappedCrest = (event) => {
  const link = event.target.closest?.("a[href^='#'], [data-go]");
  tappedCrest =
    link?.querySelector(".crest") || link?.closest(".row, tr, li")?.querySelector(".crest") || null;
};

const isVisible = (element) => {
  if (!element?.isConnected) return false;
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.bottom > HEADER_HEIGHT && box.top < innerHeight;
};

const nameForMotion = (element, name) => {
  if (element) element.style.viewTransitionName = name;
};

const banner = () => find("#main > .hero");

export const changePage = () => {
  const nextTeam = teamBySlug(currentRoute());
  const previousTeam = ui.openTeam;
  const crest = nextTeam && isVisible(tappedCrest) ? tappedCrest : null;
  const from = crest || (previousTeam ? banner() : null);
  tappedCrest = null;

  const canAnimate = document.startViewTransition && !reducedMotion.matches && !document.hidden;
  if (!canAnimate || find("dialog[open]")) {
    showPage();
    return;
  }

  let to = null;
  nameForMotion(from, "tile");
  const change = document.startViewTransition(() => {
    nameForMotion(from, "");
    showPage();
    const row = previousTeam && findAll(`.row[data-go="${previousTeam}"] .crest`).find(isVisible);
    to = nextTeam ? banner() : row;
    if (from) nameForMotion(to, "tile");
  });
  // Rejects when another page change interrupts this one, which is fine.
  change.ready.catch(() => {});
  change.finished.catch(() => {}).then(() => nameForMotion(to, ""));
};
