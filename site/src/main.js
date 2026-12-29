import { conferenceClicks, drawConferenceMenu, startConferenceMenu } from "./app/conference-picker.js";
import { accountService } from "./accounts/service.js";
import { startAccounts } from "./app/account.js";
import { connectSharedData, restoreSavedData, startPublicSite } from "./app/incoming-data.js";
import { startKeyboard } from "./app/keyboard.js";
import { changePage, noteTappedCrest } from "./app/page-change.js";
import { sidebarClicks, renderSidebar, startSidebar } from "./app/sidebar.js";
import { mainElement, redraw, redrawPlay, refresh, showPage } from "./app/router.js";
import { buildSearchIndex } from "./app/search/find.js";
import { closeSearch, searchClicks, startSearch } from "./app/search/index.js";
import { addStickyBar, stickyBarClicks } from "./app/sticky-bar.js";
import { renderDataStamp, renderTicker, tickerClicks } from "./app/ticker.js";
import { checkClicks } from "./app/web-check.js";
import { buildWire } from "./data/news.js";
import { rankTeams } from "./data/ranking.js";
import { settleEverything } from "./games/settlement.js";
import { listenForClicks } from "./lib/clicks.js";
import { findAll } from "./lib/dom.js";
import { isPublicSite } from "./lib/environment.js";
import { currentRoute } from "./lib/navigation.js";
import { page } from "./lib/page.js";
import { watchSize } from "./lib/resize.js";
import { load } from "./lib/storage.js";
import { refreshQuotes } from "./market/quote-updates.js";
import { startPicker } from "./pages/compare-picker.js";
import { compareClicks } from "./pages/compare.js";
import { followingClicks } from "./pages/following.js";
import { homeClicks, startSlideshow } from "./pages/home.js";
import { clubClicks, startClubDialog } from "./pages/play/club-dialog.js";
import { deskClicks } from "./pages/play/desk.js";
import { fiveClicks } from "./pages/play/five.js";
import { playClicks } from "./pages/play/index.js";
import { introClicks, openIntro, startIntro } from "./pages/play/intro.js";
import { profileClicks } from "./pages/play/profile.js";
import { reportClicks, saveTargetRole } from "./pages/play/scouting-report.js";
import { thesisClicks } from "./pages/play/thesis.js";
import { playoffsClicks } from "./pages/playoffs.js";
import { scorecardClicks } from "./pages/scorecard.js";
import { screenerClicks } from "./pages/screener.js";
import { standingsClicks } from "./pages/standings.js";
import { handleTabKeys, teamClicks } from "./pages/team/index.js";
import { careersClicks, submitJobSearch } from "./pages/team/job-search.js";
import { actionClicks } from "./pages/team/actions.js";
import { showFollowedOnly, wireClicks } from "./pages/wire.js";
import { renderAccountTag } from "./ui/account-tag.js";
import { renderCoinTag } from "./ui/coins.js";
import { followClicks } from "./ui/follow.js";
import { paintQuotes, priceClicks, renderQuoteSections } from "./ui/prices.js";
import { notify, showPromotion } from "./ui/toast.js";

// Starts the app: read what was saved, draw the page, listen, then connect.
const QUOTE_CHECK = 5_000;
const SETTLE_CHECK = 5 * 60_000;

const connectLayers = () => {
  Object.assign(page, {
    refresh,
    redraw,
    redrawPlay,
    reopen: showPage,
    promoted: showPromotion,
    notify,
    quoteStatusChanged: renderQuoteSections,
    quotesArrived: (changed) => {
      paintQuotes(changed);
      renderDataStamp();
    },
    profileChanged: (isCoinChange) => {
      renderCoinTag(isCoinChange);
      renderAccountTag();
    },
  });
};

const drawFrame = () => {
  addStickyBar();
  drawConferenceMenu();
  renderTicker();
  renderDataStamp();
  renderCoinTag();
  renderAccountTag();
  renderSidebar();
};

// The first match wins, so whole-row links such as [data-go] come last.
const clickHandlers = {
  ...searchClicks,
  ...stickyBarClicks,
  ...tickerClicks,
  ...actionClicks,
  ...introClicks,
  ...clubClicks,
  ...playClicks,
  ...deskClicks,
  ...fiveClicks,
  ...profileClicks,
  ...reportClicks,
  ...thesisClicks,
  ...playoffsClicks,
  ...screenerClicks,
  ...scorecardClicks,
  ...followClicks,
  ...conferenceClicks,
  ...teamClicks,
  ...careersClicks,
  ...priceClicks,
  ...standingsClicks,
  ...homeClicks,
  ...compareClicks,
  ...followingClicks,
  ...wireClicks,
  ...checkClicks,
  ...sidebarClicks,
  "[data-close]": (button) => button.closest("dialog").close(),
};

const changeHandlers = {
  "#followed-only": showFollowedOnly,
  "#report-role": saveTargetRole,
};

const listen = () => {
  document.addEventListener("click", noteTappedCrest, { capture: true });
  listenForClicks(clickHandlers);
  document.addEventListener("keydown", handleTabKeys);
  document.addEventListener("change", (event) => {
    const [, handle] = Object.entries(changeHandlers).find(([field]) => event.target.matches(field)) || [];
    handle?.(event.target);
  });
  document.addEventListener("submit", (event) => {
    if (event.target.matches("[data-job-search]")) submitJobSearch(event);
  });
  document.addEventListener("visibilitychange", refreshQuotes);
  addEventListener("hashchange", () => {
    if (location.hash === "#main") {
      mainElement.focus(); // the "Skip to content" link, not a page
      return;
    }
    closeSearch();
    changePage();
  });
  // A click on the backdrop lands on the dialog element itself.
  for (const dialog of findAll("dialog:not(#intro)")) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
  startSearch();
  startKeyboard();
  startConferenceMenu();
  startSidebar();
  startPicker();
  startClubDialog();
  startIntro();
};

const start = () => {
  rankTeams();
  restoreSavedData();
  buildWire();
  buildSearchIndex();

  connectLayers();
  drawFrame();
  listen();
  showPage();
  watchSize(mainElement);
  startSlideshow();
  setInterval(refreshQuotes, QUOTE_CHECK);
  setInterval(settleEverything, SETTLE_CHECK);

  if (!load("sawIntro") && currentRoute() === "home") openIntro();
  if (isPublicSite) {
    startPublicSite();
    if (accountService) startAccounts();
  } else {
    connectSharedData(window.hostServices);
  }
};

start();
