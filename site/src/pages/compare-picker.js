import { ui } from "../app/state.js";
import { conferenceBySlug, conferences, divisionColor } from "../data/league.js";
import { find, findAll } from "../lib/dom.js";
import { formatPercent, toneClass } from "../lib/format.js";
import { html, listOr, render } from "../lib/html.js";
import { page } from "../lib/page.js";
import { crest } from "../ui/crest.js";
import { conferenceIcon } from "../ui/icons.js";

// The dialog that changes one side of a matchup.
const dialog = find("#picker");
const search = find("#picker-search");

const matches = (team, query) =>
  `${team.name} ${team.ticker} ${conferenceBySlug(team.conference).name}`.toLowerCase().includes(query);

const choice = (team) => {
  const isCurrent = ui.matchup[ui.pickingSide] === team.slug;
  const isOther = ui.matchup[1 - ui.pickingSide] === team.slug;
  return html`<li>
    <button
      data-choose-team="${team.slug}"
      ${isCurrent ? html`aria-current="true"` : ""}
      ${isOther ? "disabled" : ""}
    >
      ${crest(team, "small")}<b>${team.name}</b
      ><em class="${toneClass(team.stats.yearGrowth)}"
        >${isOther ? "Other side" : formatPercent(team.stats.yearGrowth)}</em
      >
    </button>
  </li>`;
};

const renderChoices = () => {
  const query = search.value.trim().toLowerCase();
  const sections = conferences.map((conference) => {
    const found = conference.ranked.filter((team) => matches(team, query));
    if (!found.length) return "";
    return html`<section style="${divisionColor(conference.division)}">
      <h3>${conferenceIcon(conference)}${conference.name}</h3>
      <ul>
        ${found.map(choice)}
      </ul>
    </section>`;
  });
  render(
    find("#picker-list"),
    listOr(sections, html`<p class="empty">No ranked team matches. Private firms can’t be compared.</p>`),
  );
};

/** Shows a matchup without adding a step to the Back button. */
export const setMatchup = (first, second, focusOn) => {
  ui.matchup = [first, second];
  history.replaceState(null, "", `#compare-${first}--${second}`);
  page.redraw(focusOn);
};

export const openPicker = (side) => {
  ui.pickingSide = side;
  search.value = "";
  find("#picker-title").textContent = `Choose team ${side + 1}`;
  renderChoices();
  dialog.showModal();
  search.focus();
  find("#picker-list [aria-current]")?.scrollIntoView({ block: "center" });
};

const choose = (button) => {
  dialog.close();
  const matchup = [...ui.matchup];
  matchup[ui.pickingSide] = button.dataset.chooseTeam;
  setMatchup(...matchup, `#p${ui.pickingSide}`);
};

// Arrow keys walk the list, Enter in the search box takes the first match.
const handleKeys = (event) => {
  const options = findAll("[data-choose-team]:not(:disabled)", dialog);
  if (event.key === "Enter" && event.target === search && options.length) {
    event.preventDefault();
    options[0].click();
    return;
  }
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const next = options.indexOf(document.activeElement) + step;
  if (next < 0) search.focus();
  else options[Math.min(next, options.length - 1)]?.focus();
};

export const pickerClicks = { "[data-choose-team]": choose };

export const startPicker = () => {
  search.addEventListener("input", renderChoices);
  dialog.addEventListener("keydown", handleKeys);
};
