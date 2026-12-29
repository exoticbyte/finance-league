import { conferenceBySlug, conferences, divisionColor, divisions, teams } from "../data/league.js";
import { find, findAll } from "../lib/dom.js";
import { plural } from "../lib/format.js";
import { html, render } from "../lib/html.js";
import { navigate } from "../lib/navigation.js";
import { CHECK_ICON, conferenceIcon, FLAG_ICON } from "../ui/icons.js";
import { renderSidebar } from "./sidebar.js";
import { ui } from "./state.js";

// The menu that narrows the league to one conference.
const dialog = find("#conferences");
const button = find("#conference-button");

// Phones have room for one short word in the header.
const SHORT_NAMES = {
  bigbanks: "Commercial",
  banks: "Investment",
  wealth: "Wealth",
  private: "Private Equity",
  exchanges: "Exchanges",
  data: "Ratings",
};

const ALL_ICON = html`<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
</svg>`;

const menuRow = ({ slug, icon, name, detail, isOn }) =>
  html`<li>
    <button data-pick-conference="${slug}" aria-pressed="${isOn}">
      <span class="conference-icon">${icon}</span><span><b>${name}</b><small>${detail}</small></span
      >${CHECK_ICON}
    </button>
  </li>`;

const conferenceRow = (conference) => {
  const { ranked, teams: members, slug, name } = conference;
  const lead = ranked.length > 1 ? `, led by ${ranked[0].name}` : ", mostly private";
  return menuRow({
    slug,
    icon: conferenceIcon(conference),
    name,
    detail: plural(members.length, "team") + lead,
    isOn: false,
  });
};

const conferencesIn = (division) => conferences.filter((conference) => conference.division === division);

export const drawConferenceMenu = () => {
  const everything = {
    slug: "",
    icon: ALL_ICON,
    name: "All Conferences",
    detail: `${teams.length} teams`,
    isOn: true,
  };
  render(
    find("#conference-list"),
    html`<ul>
        ${menuRow(everything)}
      </ul>
      ${divisions.map(
        (division) =>
          html`<section style="${divisionColor(division)}">
            <h3>${FLAG_ICON}${division}</h3>
            <ul>
              ${conferencesIn(division).map(conferenceRow)}
            </ul>
          </section>`,
      )}`,
  );
};

/** Narrows the sidebar. An empty slug means every conference. */
export const setConference = (slug) => {
  ui.sidebar.conference = slug;
  const conference = conferenceBySlug(slug);
  const name = conference?.name || "All Conferences";
  const shortName = conference ? SHORT_NAMES[slug] || name : "Conferences";
  render(
    find("#conference-button-name"),
    html`<span class="full">${name}</span><span class="brief">${shortName}</span>`,
  );
  render(
    find("#conference-button-icon"),
    conference ? html`<span class="conference-icon">${conferenceIcon(conference)}</span>` : "",
  );
  button.style = conference ? divisionColor(conference.division) : "";
  for (const row of findAll("[data-pick-conference]")) {
    row.setAttribute("aria-pressed", row.dataset.pickConference === slug);
  }
  renderSidebar();
};

const pick = (row) => {
  const slug = row.dataset.pickConference;
  dialog.close();
  setConference(slug);
  navigate(`#${slug || (location.hash === "#standings" ? "standings" : "home")}`);
};

export const conferenceClicks = {
  "[data-pick-conference]": pick,
  "#conference-button": () => {
    dialog.showModal();
    button.setAttribute("aria-expanded", "true");
  },
  "#conferences-close": () => dialog.close(),
};

export const startConferenceMenu = () =>
  dialog.addEventListener("close", () => button.setAttribute("aria-expanded", "false"));
