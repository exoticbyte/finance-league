import { conferenceBySlug, teamBySlug } from "../data/league.js";
import { find, findAll } from "../lib/dom.js";
import { render } from "../lib/html.js";
import { currentRoute } from "../lib/navigation.js";
import { clearCharts } from "../lib/resize.js";
import { refreshQuotes } from "../market/quote-updates.js";
import { comparePage, mountCompare } from "../pages/compare.js";
import { followingPage } from "../pages/following.js";
import { homePage } from "../pages/home.js";
import { gameTitle, mountPlay, playPage } from "../pages/play/index.js";
import { playoffsPage } from "../pages/playoffs.js";
import { mountStandings, standingsPage } from "../pages/standings.js";
import { mountTeam, teamPage } from "../pages/team/index.js";
import { privacyPage, sourcesPage, termsPage } from "../pages/text-page.js";
import { wirePage } from "../pages/wire.js";
import { showFollowingCount } from "../ui/follow.js";
import { countUp, growBars, showBars } from "../ui/motion.js";
import { setConference } from "./conference-picker.js";
import { markSidebarRow, renderSidebar } from "./sidebar.js";
import { ui } from "./state.js";
import { renderStickyBar } from "./sticky-bar.js";
import { renderTicker } from "./ticker.js";

// Decides what to show for each address, and draws it.
export const mainElement = find("#main");

const wireWith = (filter) => () => {
  ui.wireFilter = filter;
  return wirePage();
};

// section: the tab in the main navigation that lights up.
const PAGES = {
  home: { title: "Finance League", section: "home", view: homePage, hasRail: true },
  standings: { title: "Standings", section: "league", view: () => standingsPage(), mount: mountStandings },
  playoffs: { title: "Playoffs", section: "league", view: playoffsPage },
  compare: { title: "Head to Head", section: "league", view: comparePage, mount: mountCompare },
  wire: { title: "The Wire", section: "wire", view: wirePage },
  headlines: { title: "Headlines", section: "wire", view: wireWith("news") },
  moves: { title: "Leadership Changes", section: "wire", view: wireWith("moves") },
  play: { title: "Play", section: "play", view: playPage, mount: mountPlay },
  following: { title: "Following", section: "profile", view: followingPage },
  about: { title: "Sources", section: "about", view: sourcesPage },
  terms: { title: "Terms", section: "terms", view: termsPage },
  privacy: { title: "Privacy", section: "privacy", view: privacyPage },
};

const teamRoute = (team) => ({
  team,
  title: team.name,
  section: "league",
  view: () => teamPage(team),
  mount: mountTeam,
  hasRail: true,
});

const conferenceRoute = (conference) => ({
  conference,
  title: conference.name,
  section: "league",
  view: () => standingsPage(conference),
  mount: mountStandings,
});

/** "play-five" opens a game, "compare-visa--mastercard" a matchup, anything else is a page or a slug. */
const findRoute = () => {
  const route = currentRoute();
  const [, name, detail] = route.match(/^(play|compare)-(.+)$/) || [];
  ui.activeGame = name === "play" ? detail : "";
  if (name === "compare") ui.matchup = detail.split("--");
  if (name === "play") {
    return { ...PAGES.play, title: gameTitle(detail), section: detail === "profile" ? "profile" : "play" };
  }
  if (name) return PAGES[name];
  const team = teamBySlug(route);
  if (team) return teamRoute(team);
  const conference = conferenceBySlug(route);
  if (conference) return conferenceRoute(conference);
  return Object.hasOwn(PAGES, route) ? PAGES[route] : PAGES.home;
};

const openTeam = (team) => {
  if (team && ui.openTeam !== team.slug) ui.selectedQuarter = null;
  ui.openTeam = team ? team.slug : "";
};

// The sidebar list follows the conference being looked at.
const syncConference = ({ team, conference, section }) => {
  const current = ui.sidebar.conference;
  if (conference) {
    if (current !== conference.slug) setConference(conference.slug);
    return;
  }
  const stillFits = team ? current === team.conference : section === "home";
  if (current && !stillFits) setConference("");
};

const markNavigation = (section) => {
  for (const link of findAll("[data-nav]")) {
    if (link.dataset.nav === section) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  showFollowingCount();
};

const replayEntrance = () => {
  mainElement.style.animation = "none";
  void mainElement.offsetWidth; // reading the width makes the browser start the animation over
  mainElement.style.animation = "";
};

// On phones the open tab can start off screen.
const revealCurrentTab = (row, margin) => {
  const tab = find(`${row} [aria-current]`);
  if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft - margin;
};

/**
 * Draws the current address.
 * keepScroll: stay where the visitor is. isUpdate: the same page with new data, so nothing animates.
 */
export const showPage = ({ keepScroll = false, isUpdate = false } = {}) => {
  const route = findRoute();
  openTeam(route.team);
  syncConference(route);
  document.body.classList.toggle("wide", !route.hasRail);

  clearCharts();
  mainElement.classList.toggle("still", isUpdate);
  render(mainElement, route.view());
  if (!isUpdate) replayEntrance();

  document.title = route.title === "Finance League" ? route.title : `${route.title} | Finance League`;
  markNavigation(route.section);
  markSidebarRow();
  renderStickyBar();
  route.mount?.();
  revealCurrentTab(".league-tabs", 60);
  revealCurrentTab(".sibling-links", 16);

  if (!keepScroll) {
    scrollTo({ top: 0, behavior: "instant" });
    find("#announcer").textContent = document.title;
  }
  if (isUpdate) {
    showBars();
  } else {
    growBars();
    countUp();
  }
  refreshQuotes();
};

// ---- What the other layers use, through lib/page.js ----

export const redraw = (selector = "") => {
  const top = selector ? find(selector)?.getBoundingClientRect().top : undefined;
  showPage({ keepScroll: true, isUpdate: true });
  const element = selector && find(selector);
  if (!element) return;
  if (top !== undefined) {
    scrollBy({ top: element.getBoundingClientRect().top - top, behavior: "instant" });
  }
  element.focus({ preventScroll: true });
};

export const redrawPlay = () => {
  if (currentRoute().startsWith("play") && !find("dialog[open]")) redraw();
};

let refreshFrame = 0;

// Several updates often land together, so they share one redraw. An open dialog or a
// field being typed in is left alone.
export const refresh = () => {
  if (refreshFrame) return;
  refreshFrame = requestAnimationFrame(() => {
    refreshFrame = 0;
    renderTicker();
    renderSidebar();
    if (find("dialog[open]") || document.activeElement?.matches("select, input, textarea")) return;
    const top = scrollY;
    redraw();
    scrollTo({ top, behavior: "instant" });
  });
};
