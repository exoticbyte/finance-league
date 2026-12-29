import { ui } from "../../app/state.js";
import { find, scrollBehavior } from "../../lib/dom.js";
import { navigate } from "../../lib/navigation.js";
import { page } from "../../lib/page.js";

const HEADER_HEIGHT = 130;

const scrollToTabs = () => {
  const tabs = find(".tab-row");
  if (!tabs) return;
  const top = tabs.getBoundingClientRect().top + scrollY - HEADER_HEIGHT;
  scrollTo({ top, behavior: scrollBehavior() });
};

/** Opens one tab of any team, and brings it into view. */
export const openTab = (team, tab) => {
  const isHere = ui.openTeam === team.slug;
  ui.teamTab = tab;
  if (isHere) page.redraw();
  else navigate(`#${team.slug}`);
  setTimeout(scrollToTabs, isHere ? 40 : 520); // a page change needs a moment to finish
};
