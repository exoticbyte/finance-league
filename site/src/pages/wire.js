import { live, ui, WIRE_PAGE_SIZE } from "../app/state.js";
import { allFeed, leagueItems, mostNews, moveFeed } from "../data/news.js";
import { session } from "../games/state.js";
import { find, findAll } from "../lib/dom.js";
import { monthName, plural } from "../lib/format.js";
import { html, listOr, render } from "../lib/html.js";
import { segmentedControl } from "../ui/controls.js";
import { crest } from "../ui/crest.js";
import { feedRow, moveRow, newsEmpty, startingSoon, webCheckBox } from "../ui/feed.js";

// The Wire: news, moves and results in one feed.
const FILTERS = {
  all: { name: "All", items: allFeed },
  moves: { name: "Leadership", items: moveFeed },
  news: { name: "News", items: () => live.headlines },
  results: { name: "Earnings", items: () => leagueItems.filter((item) => item.kind === "result") },
};

const monthSection = ([month, items]) => {
  const isMoves = ui.wireFilter === "moves";
  const row = isMoves ? moveRow : feedRow;
  return html`<h2 class="display month">${monthName(month)} ${month.slice(0, 4)}</h2>
    <ul class="${isMoves ? "moves" : "feed"}">
      ${items.map((item) => row(item, false))}
    </ul>`;
};

const wireList = () => {
  if (ui.wireFilter === "news" && !live.headlines.length) return newsEmpty();
  const isWanted = (item) => !ui.followedOnly || session.followed.has(item.team.slug);
  const items = FILTERS[ui.wireFilter].items().filter(isWanted);
  if (!items.length) {
    const followsNobody = ui.followedOnly && !session.followed.size;
    return html`<p class="note">${followsNobody ? "No teams followed" : "No results"}</p>`;
  }
  const months = Map.groupBy(items.slice(0, ui.wireLimit), (item) => item.date.slice(0, 7));
  return html`${ui.wireFilter === "moves" && !ui.followedOnly ? startingSoon() : ""}
  ${[...months].map(monthSection)}
  ${items.length > ui.wireLimit ? html`<button class="button load-more" data-show-more>Show More</button>` : ""}`;
};

const busiestTeams = () => {
  const row = ([team, count]) =>
    html`<li>
      <a href="#${team.slug}" data-open-tab="news"
        >${crest(team, "small")}<b>${team.name}</b><small>${plural(count, "story", "stories")}</small></a
      >
    </li>`;
  return html`<section class="most-news">
    <h2 class="heading">Most Covered</h2>
    <ul>
      ${listOr(mostNews().map(row), html`<li class="note">Loading</li>`)}
    </ul>
  </section>`;
};

export const wirePage = () =>
  html`<div class="page wire-page">
    <div class="page-header"><h1 class="display">The Wire</h1></div>
    <div class="wire-bar">
      ${segmentedControl(
        "filter",
        ui.wireFilter,
        Object.entries(FILTERS).map(([key, { name }]) => [key, name]),
        "Show",
      )}<label class="check"
        ><input type="checkbox" id="followed-only" ${ui.followedOnly ? "checked" : ""} /> Following
        Only</label
      >
    </div>
    <div class="wire-columns">
      <div id="wire-list">${wireList()}</div>
      <aside>${live.webSearch ? webCheckBox(null) : ""}${busiestTeams()}</aside>
    </div>
  </div>`;

// ---- Clicks ----

const renderList = () => render(find("#wire-list"), wireList());

const showKind = (button) => {
  ui.wireLimit = WIRE_PAGE_SIZE;
  ui.wireFilter = button.dataset.filter;
  for (const other of findAll("[data-filter]")) other.setAttribute("aria-pressed", other === button);
  renderList();
};

const showMore = () => {
  const alreadyShown = ui.wireLimit;
  ui.wireLimit += WIRE_PAGE_SIZE;
  renderList();
  const firstNew = findAll("#wire-list li:not(.starting-soon li)")[alreadyShown];
  firstNew?.querySelector("a")?.focus({ preventScroll: true });
};

export const wireClicks = { "[data-filter]": showKind, "[data-show-more]": showMore };

export const showFollowedOnly = (checkbox) => {
  ui.followedOnly = checkbox.checked;
  renderList();
};
