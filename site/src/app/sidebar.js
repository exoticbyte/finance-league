// The sidebar: a searchable list of teams, and the biggest movers above it.
const isWide = matchMedia("(min-width: 1121px)"); // narrower screens have no sidebar

// ---- The list ----

import { conferenceBySlug, shortName, teams } from "../data/league.js";
import { rankedTeams } from "../data/ranking.js";
import { session } from "../games/state.js";
import { KEEP_GOING } from "../lib/clicks.js";
import { teamColors } from "../lib/color.js";
import { find, findAll, scrollBehavior } from "../lib/dom.js";
import { changeChip, formatMoney, formatPrice } from "../lib/format.js";
import { html, listOr, render } from "../lib/html.js";
import { navigate } from "../lib/navigation.js";
import { quotedTeams, quoteFor, showsPrices } from "../market/quotes.js";
import { followButton } from "../ui/controls.js";
import { crest, smallArt, sparkline } from "../ui/crest.js";
import { ui } from "./state.js";

const teamRow = (team) => {
  const { stats } = team;
  const numbers = stats
    ? html`<b>${formatMoney(stats.revenue)}</b>${changeChip(stats.yearGrowth)}`
    : html`<em>Private</em>`;
  return html`<li
    class="row ${stats ? "" : "off"}"
    data-go="${team.slug}"
    ${ui.openTeam === team.slug ? html`aria-current="true"` : ""}
  >
    <span class="place">${team.rank ?? ""}</span>${crest(team)}<a class="team-name" href="#${team.slug}"
      ><b>${team.name}</b><small>${team.ticker || conferenceBySlug(team.conference).name}</small></a
    >${sparkline(team)}<span class="figures">${numbers}</span>${followButton(team)}
  </li>`;
};

const byName = (a, b) => a.name.localeCompare(b.name);

const ORDERS = {
  growth: (a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || byName(a, b),
  revenue: (a, b) => (b.stats?.revenue ?? -1) - (a.stats?.revenue ?? -1) || byName(a, b),
  name: byName,
};

const isInConference = (team) => !ui.sidebar.conference || team.conference === ui.sidebar.conference;

const matchesSearch = (team) => {
  const conference = conferenceBySlug(team.conference).name;
  const words = `${team.name} ${team.ticker} ${team.code} ${conference}`.toLowerCase();
  return words.includes(ui.sidebar.search.trim().toLowerCase());
};

const listedTeams = () =>
  teams
    .filter((team) => isInConference(team) && matchesSearch(team))
    .filter((team) => !ui.sidebar.followedOnly || session.followed.has(team.slug))
    .sort(ORDERS[ui.sidebar.order]);

// ---- The movers ----

const MOVERS_SHOWN = 10;

const moverCard = (team, usesPrices) => {
  const quote = usesPrices ? quoteFor(team) : null;
  const { revenue, yearGrowth } = team.stats || {};
  return html`<a class="mover" href="#${team.slug}" style="${teamColors(team)}"
    >${smallArt(team)}<span
      ><b class="display">${team.name}</b><small>${shortName(conferenceBySlug(team.conference))}</small></span
    ><span class="mover-end"
      ><b class="display">${quote ? formatPrice(quote.price) : formatMoney(revenue, 1)}</b
      >${quote ? changeChip(quote.change) : changeChip(yearGrowth, 0)}</span
    ></a
  >`;
};

const renderMovers = () => {
  const quoted = showsPrices() ? quotedTeams().filter(isInConference) : [];
  const usesPrices = quoted.length > 0;
  const change = (team) => Math.abs(usesPrices ? quoteFor(team).change : team.stats.yearGrowth);
  const movers = (usesPrices ? quoted : rankedTeams.filter(isInConference))
    .toSorted((a, b) => change(b) - change(a))
    .slice(0, MOVERS_SHOWN);
  render(find("#movers-title"), usesPrices ? "Top Movers" : html`Top Movers <small>Past Year</small>`);
  render(
    find("#movers"),
    listOr(
      movers.map((team) => moverCard(team, usesPrices)),
      html`<p class="empty">Not ranked</p>`,
    ),
  );
};

export const renderSidebar = () => {
  if (!isWide.matches) return;
  const { conference, followedOnly } = ui.sidebar;
  const list = listedTeams();
  find("#sidebar-count").textContent = list.length;
  find("#sidebar-name").textContent = conference ? conferenceBySlug(conference).name : "All Teams";
  render(
    find("#team-list"),
    listOr(
      list.map(teamRow),
      html`<li class="empty">${followedOnly ? "No teams followed" : "No results"}</li>`,
    ),
  );
  renderMovers();
};

/** Highlights the open team, and brings it into view when it's far down the list. */
export const markSidebarRow = () => {
  for (const row of findAll("#team-list .row")) {
    if (row.dataset.go === ui.openTeam) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
  }
  const row = ui.openTeam && find(`#team-list .row[data-go="${ui.openTeam}"]`);
  if (!row) return;
  const list = find("#sidebar");
  const isAbove = row.offsetTop < list.scrollTop + 60;
  const isBelow = row.offsetTop > list.scrollTop + list.clientHeight - 80;
  if (isAbove || isBelow) {
    list.scrollTo({ top: row.offsetTop - list.clientHeight / 2, behavior: scrollBehavior() });
  }
};

const sortTeams = (button) => {
  ui.sidebar.order = button.dataset.order;
  for (const other of findAll("[data-order]")) other.setAttribute("aria-pressed", other === button);
  renderSidebar();
};

const toggleFollowedOnly = (button) => {
  ui.sidebar.followedOnly = !ui.sidebar.followedOnly;
  button.setAttribute("aria-pressed", ui.sidebar.followedOnly);
  renderSidebar();
};

export const sidebarClicks = {
  "[data-order]": sortTeams,
  "#sidebar-followed": toggleFollowedOnly,
  // A row works as one big link, except where it holds a link or button of its own.
  "[data-go]": (row, event) => {
    if (event.target.closest("a, button")) return KEEP_GOING;
    navigate(`#${row.dataset.go}`);
    return undefined;
  },
};

export const startSidebar = () => {
  isWide.addEventListener("change", renderSidebar);
  find("#sidebar-search").addEventListener("input", (event) => {
    ui.sidebar.search = event.target.value;
    renderSidebar();
  });
};
