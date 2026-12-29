// The Overview tab: revenue first, then what the company is and who's near it.
// ---- Revenue ----

import { conferenceBySlug, conferenceOrder } from "../../data/league.js";
import { whatsNext } from "../../data/legacy.js";
import { linkedInUrl, secFilingsUrl } from "../../data/links.js";
import { allFeed, KIND_LABELS, outletName } from "../../data/news.js";
import { teamColors } from "../../lib/color.js";
import { externalLink } from "../../lib/dom.js";
import { isPublicSite } from "../../lib/environment.js";
import { changeChip, formatDate, formatMoney, formatPercent, initials, toneClass } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { pricesUnavailable } from "../../market/quotes.js";
import { conferenceRow } from "../../ui/conference-row.js";
import { countedLabel, linkButton } from "../../ui/controls.js";
import { outsidePrices } from "../../ui/outside-prices.js";
import { sharePriceBox } from "../../ui/prices.js";
import { scorecardStrip } from "../scorecard.js";
import { gameLog } from "./game-log.js";
import { quickCall } from "./quick-call.js";

const adjustmentBasis = ({ basis }) => {
  if (!basis) return "No Adjusted Figure Published";
  return basis === "company" ? "Company-Reported Figure" : "Calculated From Filing";
};

/** How growth was counted, shown only when it isn't what the company reported. */
const whatCounts = (team) => {
  const { adjustment, yearGrowth, countedGrowth } = team.stats;
  if (!adjustment) return "";
  return html`<section class="what-counts">
    <h2 class="heading">Adjusted Growth</h2>
    <dl>
      <div>
        <dt>Reported</dt>
        <dd class="display">${formatPercent(yearGrowth)}</dd>
      </div>
      <div>
        <dt>${adjustment.kind === "deal" ? "Acquired" : "Excluded"}</dt>
        <dd>${adjustment.leftOut}</dd>
      </div>
      <div>
        <dt>Adjusted</dt>
        <dd class="display ${toneClass(countedGrowth)}">${countedLabel(team)}</dd>
      </div>
    </dl>
    <p class="tags">
      <span>${adjustmentBasis(adjustment)}</span><span>${externalLink(adjustment.source, "Source")}</span>
    </p>
  </section>`;
};

const quarterlyRevenue = (team) => {
  const note = team.revenueNote || (team.conference === "private" ? "Includes investment gains" : "");
  return html`<h2 class="visually-hidden">Revenue Chart</h2>
    <div id="chart" style="${teamColors(team)}"></div>
    ${note ? html`<p class="note">${note}</p>` : ""}${whatCounts(team)}${gameLog(team)}
    ${scorecardStrip(team)}`;
};

const yearlyRevenue = ({ revenue, growth, yearTo, source }) =>
  html`<div class="yearly-revenue">
    <h2>Annual Revenue, ${yearTo}</h2>
    <p class="display">${formatMoney(revenue, 1)}</p>
    <p>${changeChip(growth)} Year Over Year. ${externalLink(source, "Source")}</p>
    <p class="tags"><span>Annual Reporting</span><span>Not Ranked</span></p>
  </div>`;

const UNDISCLOSED = html`<div class="yearly-revenue">
  <h2>Revenue</h2>
  <p class="display">Not Disclosed</p>
  <p class="tags"><span>Private</span><span>Not Ranked</span></p>
</div>`;

const revenueSection = (team) => {
  if (team.stats) return quarterlyRevenue(team);
  return team.annualRevenue ? yearlyRevenue(team.annualRevenue) : UNDISCLOSED;
};

const revenueSource = (team) => {
  if (!team.stats) return "";
  const other = team.revenueSource === "sa" ? "Stock Analysis, " : "";
  return html`<p class="sources">Source: ${other}${externalLink(secFilingsUrl(team), "Company Filings")}</p>`;
};

// ---- The company ----

const about = (team) => {
  const facts = [
    ["Revenue Sources", team.business.replace(/\.$/, "")],
    ["Known For", team.knownFor.join(", ")],
    ["Headquarters", team.headquarters],
  ];
  return html`<section class="about">
    <h2 class="heading">About ${team.name}</h2>
    <p>${team.summary}</p>
    <dl class="key-values">
      ${facts.map(
        ([name, text]) =>
          html`<div>
            <dt>${name}</dt>
            <dd>${text}</dd>
          </div>`,
      )}
    </dl>
    <p class="links">
      ${linkButton(team.website, "Website")}
      ${team.ticker ? linkButton(secFilingsUrl(team), "SEC Filings") : ""}
      ${linkButton(linkedInUrl("companies", team.name), "LinkedIn")}
    </p>
  </section>`;
};

const conferenceTable = (team) => {
  const conference = conferenceBySlug(team.conference);
  return html`<section class="conference-section">
    <h2 class="heading">${conference.name}</h2>
    <ol class="conference-table">
      ${conferenceOrder(conference).map((other) => conferenceRow(other, team))}
    </ol>
  </section>`;
};

// ---- The side column ----

const publicPrice = (team) => {
  if (!isPublicSite || !pricesUnavailable() || !team.ticker || team.soldTo) return "";
  return html`<section>
    <h2>Share Price</h2>
    ${outsidePrices([team])}
  </section>`;
};

const inCharge = (team) =>
  html`<section>
    <h2>Leadership</h2>
    <ul class="people-short">
      ${team.people.slice(0, 3).map(
        ({ name, role }) =>
          html`<li>
            <span class="monogram" style="${teamColors(team)}">${initials(name)}</span
            ><span><b>${name}</b><small>${role}</small></span>
          </li>`,
      )}
    </ul>
    <button class="more-link" data-tab="office">View All</button>
  </section>`;

const comingUp = (team) => {
  const plans = whatsNext(team).slice(0, 2);
  const row = ({ when, text, url }) =>
    html`<li>
      <b>${when}</b><span>${url?.startsWith("#") ? html`<a href="${url}">${text}</a>` : text}</span>
    </li>`;
  return html`<section>
    <h2>Upcoming</h2>
    <ol class="timeline small">
      ${plans.map(row)}
    </ol>
  </section>`;
};

const latestNews = (team) => {
  const items = allFeed()
    .filter((item) => item.team === team && item.kind !== "result")
    .slice(0, 3);
  if (!items.length) return "";
  const row = ({ url, role, kind, title, source, date }) =>
    html`<li>
      <a href="${url}" target="_blank" rel="noopener"
        >${role ? `${KIND_LABELS[kind]}: ${title}, ${role}` : title}</a
      ><small>${source ? `${outletName(source)}, ` : ""}${formatDate(date, false)}</small>
    </li>`;
  return html`<section>
    <h2>Latest News</h2>
    <ul class="headline-links">
      ${items.map(row)}
    </ul>
    <button class="more-link" data-tab="news">All News</button>
  </section>`;
};

export const overviewTab = (team) =>
  html`<div class="with-side-column">
    <div>${revenueSection(team)}${about(team)}${conferenceTable(team)}${revenueSource(team)}</div>
    <aside class="side-column">
      ${sharePriceBox(team)}${publicPrice(team)}${quickCall(team)}${inCharge(team)}${comingUp(team)}
      ${latestNews(team)}
    </aside>
  </div>`;
