import { live } from "../../app/state.js";
import { conferenceBySlug } from "../../data/league.js";
import { teamColors } from "../../lib/color.js";
import { html } from "../../lib/html.js";
import { linkButton } from "../../ui/controls.js";
import { OUT_ICON } from "../../ui/icons.js";
import { jobSearchForm } from "./job-search.js";
import { companySnapshot } from "./snapshot.js";

// The Careers tab: where to apply, and what it takes to get in.
const headOfHiring = ({ people }) =>
  people.find((person) => person.code === "TALENT") ||
  people.find((person) => person.code === "CHRO") ||
  people.find((person) => /human resources/i.test(person.role));

const hiringLead = (team) => {
  const lead = headOfHiring(team);
  if (!lead) return "";
  return html`<p class="tags">
    <span>Head of ${lead.code === "TALENT" ? "Recruiting" : "HR"}: ${lead.name}</span>
  </p>`;
};

const tags = (list) => html`<span class="skill-tags">${list.map((item) => html`<i>${item}</i>`)}</span>`;

/** Where to apply: the company's own job pages, on its own site. */
const applyPanel = (team, isHolding) => {
  const { jobs, students } = team.careers || {};
  const row = (name, address) =>
    html`<li>
      <b>${name}</b
      ><a
        class="button primary"
        href="${address}"
        target="_blank"
        rel="noopener"
        aria-label="Apply, ${name} at ${team.name}"
        >Apply${OUT_ICON}</a
      >
    </li>`;
  return html`<ul class="apply">
    ${jobs ? row(isHolding ? "Jobs at Berkshire Companies" : "All Open Jobs", jobs) : ""}
    ${students ? row("Students and Graduates", students) : ""}
    ${jobs || students ? "" : html`<li><b>No Public Job Page</b>${linkButton(team.website, "Company Website")}</li>`}
  </ul>`;
};

/** A role is a search for openings at this company where searching is possible, and plain text elsewhere. */
const roleTags = (roles, canSearch) =>
  canSearch
    ? html`<span class="skill-tags"
        >${roles.map((role) => html`<button type="button" data-job-role="${role}">${role}</button>`)}</span
      >`
    : tags(roles);

export const careersTab = (team) => {
  const { firstJobs, skills } = conferenceBySlug(team.conference);
  // Berkshire Hathaway hires through the companies it owns.
  const isHolding = team.slug === "berkshire";
  const canSearch = !!live.webSearch && !!team.careers?.jobs && !isHolding;
  return html`<section class="careers" style="${teamColors(team)}">
    <h2 class="display">Careers at ${team.name}</h2>
    ${isHolding ? "" : hiringLead(team)} ${applyPanel(team, isHolding)}
    <div class="careers-grid">
      ${canSearch ? jobSearchForm(team) : ""}
      <div class="getting-in">
        <dl>
          <div>
            <dt>Common Entry-Level Roles</dt>
            <dd>${roleTags(firstJobs, canSearch)}</dd>
          </div>
          <div>
            <dt>Common Skills</dt>
            <dd>${tags(skills)}</dd>
          </div>
        </dl>
      </div>
    </div>
    ${companySnapshot(team)}
  </section>`;
};
