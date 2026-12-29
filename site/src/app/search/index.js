import { divisionColor } from "../../data/league.js";
import { find, findAll } from "../../lib/dom.js";
import { html, listOr, render } from "../../lib/html.js";
import { crest } from "../../ui/crest.js";
import { conferenceIcon, pathIcon } from "../../ui/icons.js";
import { commandsFor } from "./commands.js";

// The search dialog, opened with the search button, / or Ctrl K.
const dialog = find("#search");
const field = find("#search-input");

let commands = [];
let active = 0;

const commandIcon = ({ team, conference, icon }) => {
  if (team) return crest(team, "small");
  if (conference) {
    return html`<span class="conference-icon" style="${divisionColor(conference.division)}"
      >${conferenceIcon(conference)}</span
    >`;
  }
  return pathIcon(icon);
};

const commandRow = (command, index) => {
  const startsGroup = command.group !== commands[index - 1]?.group;
  return html`${startsGroup ? html`<li class="result-group" role="presentation">${command.group}</li>` : ""}
    <li role="option" id="h${index}" data-result="${index}" aria-selected="${index === active}">
      ${commandIcon(command)}<b>${command.name}</b><em>${command.detail}</em>
    </li>`;
};

const select = (index) => {
  active = index;
  findAll("[data-result]").forEach((row, position) => row.setAttribute("aria-selected", position === active));
  field.setAttribute("aria-activedescendant", commands[active] ? `h${active}` : "");
  render(find("#search-preview"), commands[active]?.preview() || "");
};

const showResults = (query) => {
  field.value = query;
  commands = commandsFor(query);
  active = 0;
  render(find("#search-results"), listOr(commands.map(commandRow), html`<li class="empty">No results</li>`));
  select(0);
};

const run = (index) => {
  const command = commands[index];
  if (!command) return;
  if (command.fill) {
    showResults(command.fill);
    field.focus();
    return;
  }
  dialog.close();
  command.run();
};

export const openSearch = () => {
  if (dialog.open) return;
  for (const other of findAll("dialog[open]")) other.close();
  dialog.showModal();
  showResults("");
  field.focus();
};

export const closeSearch = () => dialog.close();

export const searchClicks = {
  "[data-result]": (row) => run(Number(row.dataset.result)),
  "[data-open-search]": openSearch,
};

const handleKeys = (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    run(active);
    return;
  }
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step || !commands.length) return;
  event.preventDefault();
  select((active + step + commands.length) % commands.length);
  find(`#h${active}`).scrollIntoView({ block: "nearest" });
};

export const startSearch = () => {
  find("#search-open").addEventListener("click", openSearch);
  field.addEventListener("input", () => showResults(field.value));
  field.addEventListener("keydown", handleKeys);
  dialog.addEventListener("pointermove", (event) => {
    const row = event.target.closest("[data-result]");
    if (row && Number(row.dataset.result) !== active) select(Number(row.dataset.result));
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    find("#search-shortcut").textContent = "⌘K";
    find("#search-open").setAttribute("aria-keyshortcuts", "Meta+K");
  }
};
