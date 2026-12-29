import { ui } from "../../app/state.js";
import { askWebForList, searchErrorText } from "../../data/ask-web.js";
import { teamBySlug } from "../../data/league.js";
import { HIRING_SYSTEMS, siteOf } from "../../data/links.js";
import { isDay, todayLocal } from "../../lib/dates.js";
import { find, findAll, scrollBehavior } from "../../lib/dom.js";
import { formatDate } from "../../lib/format.js";
import { html, render } from "../../lib/html.js";
import { reportProblem } from "../../lib/report.js";
import { segmentedControl } from "../../ui/controls.js";
import { OUT_ICON } from "../../ui/icons.js";

// "Find Openings" on the Careers tab: live jobs from the company's own site.
const MOST_JOBS = 8;

const LEVELS = {
  Any: "any level",
  Internship: "internships and summer programs",
  "Entry Level": "entry-level jobs that need two years of experience or less",
  Experienced: "jobs for experienced people",
};

const jobRow = ({ title, place, posted, url }) => {
  const details = [place, posted && `posted ${formatDate(posted, false)}`].filter(Boolean).join(", ");
  return html`<li>
    <a href="${url}" target="_blank" rel="noopener"
      ><b>${title}</b><small>${details}</small><em>Apply${OUT_ICON}</em></a
    >
  </li>`;
};

const results = (team) => {
  const found = ui.jobResults[team.slug];
  const note = (text) => html`<p class="note">${text}</p>`;
  if (ui.jobSearchSlug === team.slug) return note("Searching");
  if (!found) return "";
  if (found.error) return note(found.error);
  if (!found.jobs.length) return note("No matches");
  return html`<ul class="openings">
    ${found.jobs.map(jobRow)}
  </ul>`;
};

export const jobSearchForm = (team) =>
  html`<form class="job-form" data-job-search="${team.slug}">
    <h3>Find Openings</h3>
    ${segmentedControl(
      "job-level",
      ui.jobLevel,
      Object.keys(LEVELS).map((level) => [level, level]),
      "Experience level",
    )}<label class="visually-hidden" for="job-words">Role or city</label
    ><input
      id="job-words"
      type="text"
      maxlength="60"
      autocomplete="off"
      placeholder="Role or city, like analyst in Baltimore"
      value="${ui.jobQuery}"
    /><button class="button primary" ${ui.jobSearchSlug ? "disabled" : ""}>Find Openings</button>
    <div id="job-results" aria-live="polite">${results(team)}</div>
  </form>`;

const writeQuestion = (team, sites) => {
  const words = ui.jobQuery.replace(/["\n]/g, " ");
  const matching = words ? `, matching these words from the visitor: "${words}"` : "";
  return [
    `Today is ${todayLocal()}. Find jobs open right now at`,
    `${team.name}${team.ticker ? ` (${team.ticker})` : ""}, the finance company based in ${team.headquarters}.`,
    `Wanted: ${LEVELS[ui.jobLevel]}${matching}.`,
    `Search the company's own careers site first (${sites.join(" and ")}) and the hiring system it uses.`,
    "Do not use LinkedIn, Indeed, Glassdoor or other job boards.",
    "Only include a job if your search results show its own page.",
    `Answer with only a JSON array of up to ${MOST_JOBS} items, best match first, each`,
    '{"title":"exact job title","place":"city, state","posted":"YYYY-MM-DD or empty if not shown",',
    '"url":"the exact link from your search results"}. If nothing fits, answer [].',
  ].join(" ");
};

const cleanJobs = (rows, team, sites) => {
  const ownHosts = [...sites, team.website].map(siteOf).filter(Boolean);
  const isOfficial = (url) => ownHosts.includes(siteOf(url)) || HIRING_SYSTEMS.test(url);
  const jobs = rows.filter((row) => typeof row.title === "string" && isOfficial(row.url));
  const unique = [...new Map(jobs.map((job) => [job.url, job])).values()];
  return unique.slice(0, MOST_JOBS).map(({ title, place, posted, url }) => ({
    title: title.slice(0, 110),
    place: String(place || "").slice(0, 60),
    posted: isDay(posted) && posted <= todayLocal() ? posted : "",
    url,
  }));
};

const renderResults = (team) => {
  if (ui.openTeam !== team.slug || !find("#job-results")) return;
  render(find("#job-results"), results(team));
  find(".job-form .button").disabled = !!ui.jobSearchSlug;
};

export const submitJobSearch = async (event) => {
  event.preventDefault();
  const team = teamBySlug(event.target.dataset.jobSearch);
  const sites = Object.values(team.careers);
  if (ui.jobSearchSlug) return;
  ui.jobQuery = find("#job-words").value.trim();
  ui.jobSearchSlug = team.slug;
  renderResults(team);
  try {
    const rows = await askWebForList(writeQuestion(team, sites));
    ui.jobResults[team.slug] = { jobs: cleanJobs(rows, team, sites) };
  } catch (error) {
    reportProblem("the job search failed", error);
    ui.jobResults[team.slug] = { error: searchErrorText(error) };
  }
  ui.jobSearchSlug = "";
  renderResults(team);
};

/** Looks for one entry-level role at the company on screen. */
const searchRole = ({ dataset }) => {
  const form = find(".job-form");
  if (ui.jobSearchSlug || !form) return;
  find('[data-job-level="Entry Level"]').click();
  find("#job-words").value = dataset.jobRole;
  form.requestSubmit();
  form.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
};

export const careersClicks = {
  "[data-job-role]": searchRole,
  "[data-job-level]": (button) => {
    ui.jobLevel = button.dataset.jobLevel;
    for (const other of findAll("[data-job-level]")) other.setAttribute("aria-pressed", other === button);
  },
};
