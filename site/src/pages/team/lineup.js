import { linkedInUrl } from "../../data/links.js";
import { moveFeed } from "../../data/news.js";
import { tenureLabel, yearsInRole } from "../../data/people.js";
import { teamColors } from "../../lib/color.js";
import { formatDate, initials, plural } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { bannerArt } from "../../ui/crest.js";
import { moveRow } from "../../ui/feed.js";

// The Lineup tab: who runs the company, how long they've done it, and who's coming or going.
/** What goes on the shirt: years in the job, R for a rookie, or initials when no date is published. */
const shirtNumber = (person) => {
  const years = yearsInRole(person);
  if (years === null) return initials(person.name);
  return years === 0 ? "R" : years;
};

const personLinks = (person, team) =>
  html`<span class="person-links"
    >${person.source ? html`<a href="${person.source}" target="_blank" rel="noopener" aria-label="Source for ${person.name}">Source</a>` : ""}<a
      href="${linkedInUrl("people", `${person.name} ${team.name}`)}"
      target="_blank"
      rel="noopener"
      aria-label="Search LinkedIn for ${person.name}"
      >LinkedIn</a
    ></span
  >`;

// ---- The captain ----

const numberCaption = (years) => {
  if (years === null) return "";
  if (years === 0) return "First Year";
  return years === 1 ? "Year in Role" : "Years in Role";
};

const captainCard = (person, team) => {
  const known = team.figures.find((figure) => figure.name === person.name);
  const tenure = tenureLabel(person);
  return html`<article class="captain ${team.palette.isLight ? "light" : ""}">
    <div class="hero-art">${bannerArt(team, false)}</div>
    <div class="captain-number" aria-hidden="true">
      <b class="display">${shirtNumber(person)}</b><small>${numberCaption(yearsInRole(person))}</small>
    </div>
    <div class="captain-text">
      <p>${person.role}</p>
      <h3 class="display">${person.name}</h3>
      ${known ? html`<p class="captain-note">${known.text}</p>` : ""}
      <p class="tags">
        ${person.since ? html`<span>Since ${person.since}</span>` : ""}${tenure ? html`<span>${tenure}</span>` : ""}
      </p>
      ${personLinks(person, team)}
    </div>
  </article>`;
};

// ---- Everyone else ----

const shirt = (person) => {
  const years = yearsInRole(person);
  const spoken = { null: "Start date not published", 0: "New in role" }[years];
  return html`<span
    class="shirt ${years === 0 ? "new" : ""}"
    aria-label="${spoken || `${plural(years, "year")} in role`}"
    ><svg viewBox="0 0 64 60" aria-hidden="true">
      <path d="M20 3L3 13l6 14 8-4v34h30V23l8 4 6-14L44 3c-3 7-21 7-24 0z" /></svg
    ><b class="display">${shirtNumber(person)}</b></span
  >`;
};

const rosterRow = (person, team, longest) => {
  const years = yearsInRole(person);
  const note = years === 0 ? "New in Role" : tenureLabel(person);
  const width = years === null ? 0 : Math.max(3, (100 * years) / longest);
  return html`<li>
    ${shirt(person)}<span class="roster-name"
      ><b>${person.name}</b><small>${person.role}</small>${note ? html`<em>${note}</em>` : ""}</span
    ><span class="tenure-bar" aria-hidden="true"
      ><i style="width:${width.toFixed(0)}%"></i
      ><small>${person.since ? `Since ${person.since}` : ""}</small></span
    >${personLinks(person, team)}
  </li>`;
};

const movesSection = (team) => {
  const isInvolved = ({ team: main, from, to }) => main === team || [from, to].includes(team.slug);
  const moves = moveFeed().filter(isInvolved);
  return html`<section class="lineup-moves">
    <h2 class="display">Leadership Changes</h2>
    ${
      moves.length
        ? html`<ul class="moves">
            ${moves.map((move) => moveRow(move))}
          </ul>`
        : html`<p class="note">No changes this year</p>`
    }
  </section>`;
};

export const lineupTab = (team) => {
  const { people } = team;
  const chiefs = people.filter((person) => person.code === "CEO").slice(0, 2);
  const captains = chiefs.length ? chiefs : people.slice(0, 1);
  const roster = people.filter((person) => !captains.includes(person));
  const longest = Math.max(1, ...people.map((person) => yearsInRole(person) ?? 0));
  const checked = people.find((person) => person.checked)?.checked;
  return html`<h2 class="visually-hidden">Leadership</h2>
    <div class="lineup" style="${teamColors(team)}">
      <div class="captains ${captains.length > 1 ? "split" : ""}">
        ${captains.map((person) => captainCard(person, team))}
      </div>
      <div class="roster-header">
        <h3 class="display">Leadership Team</h3>
        <span>Jersey: Years in Role</span>
      </div>
      <ol class="roster-list">
        ${roster.map((person) => rosterRow(person, team, longest))}
      </ol>
    </div>
    ${movesSection(team)}${checked ? html`<p class="note">Updated ${formatDate(checked)}</p>` : ""}`;
};
