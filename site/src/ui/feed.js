import { live } from "../app/state.js";
import { teamBySlug } from "../data/league.js";
import { liveSources } from "../data/links.js";
import { itemDate, KIND_LABELS, moveRoute, outletName, upcomingStarts } from "../data/news.js";
import { externalLink } from "../lib/dom.js";
import { formatDate, formatQuarter, monthName } from "../lib/format.js";
import { html } from "../lib/html.js";
import { crest } from "./crest.js";
import { ARROW_ICON, moveIcon } from "./icons.js";

// Rows for news and moves, and the box that searches the web.
const isFiling = (url) => url.includes("sec.gov");

const headline = ({ title, url }) =>
  url ? html`<a href="${url}" rel="noopener" target="_blank">${title}</a>` : title;

const kindTag = ({ kind }) => html`<span class="kind ${kind}">${KIND_LABELS[kind]}</span>`;

// ---- News rows ----

const newsRow = (item, withYear) =>
  html`<li>
    ${crest(item.team)}
    <div>
      <p class="feed-team">
        <a href="#${item.team.slug}">${item.team.name}</a
        >${item.isMove ? html`<span class="kind move">Leadership</span>` : ""}
      </p>
      <p class="feed-headline">${headline(item)}</p>
      ${item.text ? html`<p class="feed-detail">${item.text}</p>` : ""}${item.source ? html`<p class="feed-source">${outletName(item.source)}</p>` : ""}
    </div>
    <time datetime="${item.date}">${formatDate(item.date, withYear)}</time>
  </li>`;

const leagueRow = (item, withYear) => {
  const isResult = item.kind === "result";
  return html`<li>
    ${crest(item.team)}
    <div>
      <p class="feed-team">
        <a href="#${item.team.slug}">${item.team.name}</a>${kindTag(item)}
        ${item.team.isFresh && isResult ? html`<span class="kind new">New</span>` : ""}
      </p>
      <p class="feed-headline">${item.title}</p>
      ${item.role ? html`<p class="feed-role">${item.role}</p>` : ""}
      <p class="feed-detail">
        ${item.text}. ${externalLink(item.url, isFiling(item.url) ? "Filing" : "Article")}
      </p>
    </div>
    <time datetime="${item.date}"
      >${isResult ? formatQuarter(item.date, true) : itemDate(item, withYear)}</time
    >
  </li>`;
};

export const feedRow = (item, withYear = true) =>
  item.kind === "news" ? newsRow(item, withYear) : leagueRow(item, withYear);

/** What to say when there are no headlines to show. */
export const newsEmpty = () => {
  const text = {
    wait: "Loading headlines…",
    off: "Headlines unavailable",
    error: "Headlines didn’t load",
    ready: "No headlines",
  }[live.newsStatus];
  return html`<p class="note">${text}</p>`;
};

// ---- Move rows: who came from where ----

const placeOf = (name, icon) => {
  const team = teamBySlug(name);
  return team ? crest(team) : icon;
};

const moveEnds = ({ kind, team, from, to }) =>
  kind === "out"
    ? [crest(team), placeOf(to, moveIcon("out"))]
    : [placeOf(from, kind === "up" ? moveIcon("up") : moveIcon("in", from)), crest(team)];

export const moveRow = (item, withYear = true) => {
  if (item.kind === "news") {
    return html`<li class="move-row">
      <span class="move-crests one">${crest(item.team)}</span>
      <div>
        <p class="feed-team"><a href="#${item.team.slug}">${item.team.name}</a></p>
        <p class="feed-headline">${headline(item)}</p>
        <p class="feed-source">${item.source}</p>
      </div>
      <time datetime="${item.date}">${formatDate(item.date, withYear)}</time>
    </li>`;
  }
  const [start, end] = moveEnds(item);
  return html`<li class="move-row">
    <span class="move-crests">${start}${ARROW_ICON}${end}</span>
    <div>
      <p class="feed-team"><a href="#${item.team.slug}">${moveRoute(item)}</a>${kindTag(item)}</p>
      <p class="feed-headline">${item.title}<span>${item.role}</span></p>
      <p class="feed-detail">
        ${item.text}. ${externalLink(item.url, isFiling(item.url) ? "Filing" : "Article")}
      </p>
    </div>
    <time datetime="${item.date}">${itemDate(item, withYear)}</time>
  </li>`;
};

const startLabel = ({ move, days }) => {
  if (move.isEarliest) return "Earliest date";
  return days === 1 ? "Tomorrow" : `In ${days} days`;
};

const startRow = (start) => {
  const { team, move } = start;
  return html`<li>
    <a href="#${team.slug}" data-open-tab="office"
      ><time datetime="${move.starts}"
        ><b class="display">${Number(move.starts.slice(8))}</b>${monthName(move.starts).slice(0, 3)}</time
      >${crest(team)}<span><b>${move.name}</b><small>${move.role}, ${team.name}</small></span
      ><em>${startLabel(start)}</em></a
    >
  </li>`;
};

/** Hires announced but not yet in the job. */
export const startingSoon = () => {
  const starts = upcomingStarts();
  if (!starts.length) return "";
  return html`<section class="starting-soon">
    <h2 class="heading">Upcoming Appointments</h2>
    <ol>
      ${starts.map(startRow)}
    </ol>
  </section>`;
};

// ---- Searching the web ----

const foundRow = (item, showsTeam) => {
  const details = [showsTeam && item.team.name, outletName(item.source), formatDate(item.date)];
  return html`<li>
    <a href="${item.url}" target="_blank" rel="noopener">${item.title}</a
    ><small>${details.filter(Boolean).join(" · ")}</small>
  </li>`;
};

export const webCheckResults = (team) => {
  const slug = team ? team.slug : "";
  const check = live.webChecks[slug];
  if (live.checkingSlug === `${slug}!`) return html`<p class="checking"><i></i>Searching</p>`;
  if (!check) return "";
  if (check.error) return html`<p class="note">${check.error}</p>`;
  if (!check.items.length) return html`<p class="note">No new results</p>`;
  return html`<p class="check-note"><i></i>Latest Results</p>
    <ul class="new-headlines">
      ${check.items.map((item) => foundRow(item, !team))}
    </ul>`;
};

export const webCheckBox = (team) =>
  html`<section class="web-check">
    <div><h2>${live.webSearch ? "Latest Headlines" : "News Sources"}</h2></div>
    ${live.webSearch ? html`<button class="button primary" data-web-check="${team ? team.slug : ""}">Search the Web</button>` : ""}
    <div id="fresh" aria-live="polite">${webCheckResults(team)}</div>
    ${
      team
        ? html`<ul class="outlets">
            ${liveSources(team).map(
              ([name, detail, address]) =>
                html`<li>
                  <a href="${address}" target="_blank" rel="noopener"
                    ><b>${name}</b><small>${detail}</small></a
                  >
                </li>`,
            )}
          </ul>`
        : ""
    }
  </section>`;
