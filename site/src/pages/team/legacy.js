// The Legacy tab: where the company came from, what it has won, who it's up against
// and how it makes money.
// ---- Facts and people ----

import { recentRivalQuarters } from "../../data/head-to-head.js";
import { league, teamBySlug } from "../../data/league.js";
import { accolades, bestQuarter, leagueComparisons, originFact, whatsNext } from "../../data/legacy.js";
import { teamColors } from "../../lib/color.js";
import { externalLink } from "../../lib/dom.js";
import { formatMoney, formatPercent, formatQuarter, ordinal } from "../../lib/format.js";
import { html, joinHtml } from "../../lib/html.js";
import { crest } from "../../ui/crest.js";
import { TROPHY_PATHS } from "../../ui/icons.js";
import { storyStage } from "./story.js";

const foundingFacts = (team) => {
  const [originName, origin] = originFact(team);
  const best = team.quarters.length ? bestQuarter(team) : null;
  return html`<dl class="founding-facts">
    <div>
      <dt>Founded</dt>
      <dd class="display">${team.founded}</dd>
    </div>
    <div>
      <dt>${originName}</dt>
      <dd>${origin}</dd>
    </div>
    <div>
      <dt>Headquarters</dt>
      <dd>${team.headquarters}</dd>
    </div>
    ${
      best
        ? html`<div>
            <dt>Record Quarter</dt>
            <dd><b class="display">${formatMoney(best.revenue)}</b> ${formatQuarter(best.end)}</dd>
          </div>`
        : ""
    }
  </dl>`;
};

const hallOfFame = (team) =>
  html`<section>
    <h2 class="display">Key Figures</h2>
    <ul class="hall-of-fame">
      ${team.figures.map(
        ({ name, role, text, source }) =>
          html`<li>
            <div>
              <h3 class="display">${name}</h3>
              <p class="figure-role">${role}</p>
              <p>${text}</p>
              ${source ? html`<small>${externalLink(source.url, source.name)}</small>` : ""}
            </div>
          </li>`,
      )}
    </ul>
  </section>`;

// ---- Against everyone, and against one rival ----

const comparisonRow = (team, { name, place, count, text, best, leader, leaderText }) => {
  const position = ((100 * (place - 1)) / Math.max(1, count - 1)).toFixed(1);
  return html`<li>
    <div>
      <b>${name}</b><strong class="display">${ordinal(place)}<small> of ${count}</small></strong>
    </div>
    <i class="comparison-track" aria-hidden="true"
      ><u style="left:${position}%">${crest(team, "small")}</u></i
    >
    <p>
      <span>${text}</span
      >${leader === team ? html`<span>${best} in League</span>` : html`<a href="#${leader.slug}">${best}: ${leader.name}, ${leaderText}</a>`}
    </p>
  </li>`;
};

const againstTheLeague = (team) =>
  html`<section>
    <h2 class="display">League Rankings</h2>
    <ul class="league-comparisons">
      ${leagueComparisons(team).map((row) => comparisonRow(team, row))}
    </ul>
  </section>`;

const trophyCase = (team) => {
  const won = accolades(team);
  if (!won.length) return "";
  return html`<section>
    <h2 class="display">Awards</h2>
    <ul class="trophy-case">
      ${won.map(
        ({ title, when, icon }) =>
          html`<li>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="${TROPHY_PATHS[icon]}" /></svg
            ><span><b>${title}</b><small>${when}</small></span>
          </li>`,
      )}
    </ul>
  </section>`;
};

const rivalRecord = (quarters) => {
  const won = quarters.filter((quarter) => quarter.a > quarter.b).length;
  const lost = quarters.length - won;
  const state = won > lost ? "Leads" : won < lost ? "Trails" : "Tied";
  return `${state} ${Math.max(won, lost)}–${Math.min(won, lost)} on Growth`;
};

const rivalTable = (team, rival, quarters) => {
  const row = (side, mine, theirs) =>
    html`<tr>
      <th scope="row">${side.ticker || side.name}</th>
      ${quarters.map(
        (quarter) =>
          html`<td class="${quarter[mine] > quarter[theirs] ? "winner" : ""}">
            ${formatPercent(quarter[mine], 0)}
          </td>`,
      )}
    </tr>`;
  return html`<table class="rival-table">
    <thead>
      <tr>
        <th scope="col">Growth</th>
        ${quarters.map(({ season }) => html`<th scope="col">${season}</th>`)}
      </tr>
    </thead>
    <tbody>
      ${row(team, "a", "b")}${row(rival, "b", "a")}
    </tbody>
  </table>`;
};

const theRival = (team) => {
  const rival = teamBySlug(team.rival);
  const canCompare = !!team.stats && !!rival.stats;
  const quarters = canCompare ? recentRivalQuarters(team, rival) : [];
  const link = canCompare ? `#compare-${team.slug}--${rival.slug}` : `#${rival.slug}`;
  return html`<section class="rival">
    <h2 class="display">Top Rival</h2>
    <a
      class="rival-header"
      href="${link}"
      style="--first-team:${team.palette.fill};--second-team:${rival.palette.fill}"
      >${crest(team)}<span
        ><b class="display">${rival.name}</b
        >${quarters.length ? html`<small>${rivalRecord(quarters)}</small>` : ""}</span
      >${crest(rival)}</a
    >
    ${quarters.length ? rivalTable(team, rival, quarters) : ""}
  </section>`;
};

// ---- Business model ----

// Several business lines can earn the same way, so what they do and how they are paid are told apart.
const businessModel = (team) => {
  const kinds = [...new Set(team.income.map(({ kind }) => kind))];
  const line = ({ name, text, kind }) =>
    html`<li>
      <h4>${name}</h4>
      <p>${text}</p>
      ${kinds.length > 1 && league.waysToEarn[kind].name !== name ? html`<small>${league.waysToEarn[kind].name}</small>` : ""}
    </li>`;
  const revenueType = (kind) => {
    const { name, payer, payment, example } = league.waysToEarn[kind];
    return html`<tr>
      <th scope="row">${name}</th>
      <td data-label="Paid By">${payer}</td>
      <td data-label="Pricing">${payment}</td>
      <td data-label="Example">${example}</td>
    </tr>`;
  };
  return html`<section class="business-model" style="${teamColors(team)}">
    <h2 class="display">Business Model</h2>
    <h3 class="heading">Business Lines</h3>
    <ul class="business-lines">
      ${team.income.map(line)}
    </ul>
    <h3 class="heading">How It Earns Revenue</h3>
    <table class="revenue-types">
      <thead>
        <tr>
          ${["Revenue Type", "Paid By", "Pricing", "Example"].map((name) => html`<th scope="col">${name}</th>`)}
        </tr>
      </thead>
      <tbody>
        ${kinds.map(revenueType)}
      </tbody>
    </table>
  </section>`;
};

// ---- Closer look, for teams with a longer write-up ----

const FORECAST_NAMES = { within: "In Range", above: "Beat", below: "Missed", pending: "Next" };

const forecastRecord = (forecasts) => {
  const count = (result) => forecasts.filter((forecast) => forecast.result === result).length;
  const row = ({ quarter, low, high, actual, result }) => {
    const range = `forecast ${formatMoney(low)} to ${formatMoney(high)}`;
    const outcome = actual === undefined || actual === null ? "" : `, actual ${formatMoney(actual)}`;
    return html`<li class="${result}" title="${quarter}: ${range}${outcome}">
      <b>${FORECAST_NAMES[result]}</b><span>${quarter.replace(" 20", " ’")}</span>
    </li>`;
  };
  return html`<div class="fact-box">
    <h3>Guidance Record</h3>
    <p class="display record">${count("within")}–${count("above")}–${count("below")}</p>
    <ol class="forecast-list">
      ${forecasts.map(row)}
    </ol>
  </div>`;
};

const factBox = (facts) =>
  html`<div class="fact-box">
    <dl class="facts">
      ${facts.map(
        ({ name, value, note, source }) =>
          html`<div>
            <dt>${name}</dt>
            <dd class="display">${value}</dd>
            <dd class="fact-note">${note}. ${externalLink(source, "Source")}</dd>
          </div>`,
      )}
    </dl>
  </div>`;

const closerLook = ({ closerLook: look }) => {
  if (!look) return "";
  return html`<section>
    <h2 class="display">In Depth</h2>
    <div class="two-columns">
      <div>${look.report.map((paragraph) => html`<p class="read">${paragraph}</p>`)}</div>
      <div class="boxes">${factBox(look.facts)}${forecastRecord(look.forecasts)}</div>
    </div>
  </section>`;
};

// ---- What's next, and sources ----

const planSource = ({ url = "", outlet }) => {
  if (!outlet) return "";
  const link = url.startsWith("#") ? html`<a href="${url}">${outlet}</a>` : externalLink(url, outlet);
  return html`<small>${link}</small>`;
};

const comingUp = (team) =>
  html`<section>
    <h2 class="display">Upcoming</h2>
    <ol class="timeline">
      ${whatsNext(team).map(
        (plan) =>
          html`<li><b class="display">${plan.when}</b><span>${plan.text}${planSource(plan)}</span></li>`,
      )}
    </ol>
  </section>`;

const sourceLine = ({ sources }) => {
  if (!sources) return "";
  const links = sources.map(({ name, url }) => externalLink(url, name));
  return html`<p class="sources">Sources: ${joinHtml(links, ", ")}</p>`;
};

export const legacyTab = (team) =>
  html`<h2 class="visually-hidden">History</h2>
    <div class="legacy" style="${teamColors(team)}">
      ${foundingFacts(team)}${storyStage(team)}${hallOfFame(team)}${againstTheLeague(team)}
      <div class="legacy-pair">${trophyCase(team)}${theRival(team)}</div>
      ${businessModel(team)}${closerLook(team)}${comingUp(team)}${sourceLine(team)}
    </div>`;
