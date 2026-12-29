// The front page: top stories, upcoming earnings, and the start of every section.
// ---- Top stories ----
// Who leads, the biggest share move, the newest headline and the newest leadership move.

import { live, ui } from "../app/state.js";
import { conferences, divisionColor, teamBySlug } from "../data/league.js";
import { itemDate, moveFeed, outletName, topFeed } from "../data/news.js";
import { bracketFor } from "../data/playoffs.js";
import { currentSeason, rankedTeams } from "../data/ranking.js";
import { waitingReports, weekdayDate } from "../data/schedule.js";
import { teamColors } from "../lib/color.js";
import { easternTime, todayEastern } from "../lib/dates.js";
import { find, findAll, reducedMotion } from "../lib/dom.js";
import {
  formatDate,
  formatMoney,
  formatPercent,
  formatPoints,
  formatPrice,
  monthName,
  toneClass,
} from "../lib/format.js";
import { html } from "../lib/html.js";
import { quotedTeams, quoteFor, showsPrices } from "../market/quotes.js";
import { adjustmentTag } from "../ui/controls.js";
import { bannerArt, crest } from "../ui/crest.js";
import { feedRow } from "../ui/feed.js";
import { conferenceIcon } from "../ui/icons.js";
import { marketBand } from "../ui/prices.js";

const TOP_SHOWN = 12; // in the standings preview
const BOTTOM_SHOWN = 2;

const leaderSlide = () => {
  const [first, second] = rankedTeams;
  const isClose = first.stats.margin - second.stats.margin < 1;
  return {
    tab: "Leader",
    team: first,
    eyebrow: `League Leader, ${currentSeason}`,
    title: isClose ? `${first.name} and ${second.name} Lead the League` : `${first.name} Leads the League`,
    numbers: [
      ["Revenue", formatMoney(first.stats.revenue)],
      ["Growth", formatPercent(first.stats.yearGrowth)],
      ["Vs Conference", formatPoints(first.stats.margin)],
    ],
    link: `#${first.slug}`,
    action: "View Team",
  };
};

const shareSlide = () => {
  if (!showsPrices()) return null;
  const move = (team) => Math.abs(quoteFor(team).change);
  const team = quotedTeams().reduce((most, other) => (move(other) > move(most) ? other : most));
  const quote = quoteFor(team);
  const { day } = easternTime(new Date(quote.quotedAt));
  const when = day === todayEastern() ? "today" : `on ${monthName(day)} ${Number(day.slice(8))}`;
  return {
    tab: "Top Mover",
    team,
    eyebrow: "Top Mover",
    title: `${team.name} shares ${quote.change > 0 ? "up" : "down"} ${move(team).toFixed(1)}% ${when}`,
    text: formatPrice(quote.price),
    link: `#${team.slug}`,
    action: "View Team",
  };
};

const newsSlide = (newestMove) => {
  const item = live.headlines.find((headline) => !headline.isMove && headline !== newestMove);
  if (!item) return null;
  return {
    tab: "News",
    team: item.team,
    eyebrow: `${item.team.name}, ${formatDate(item.date, false)}`,
    title: item.title,
    text: item.text,
    link: item.url || `#${item.team.slug}`,
    action: item.url ? `Read at ${outletName(item.source)}` : "View Team",
    isOutside: !!item.url,
  };
};

const MOVE_VERBS = { in: "arriving as", out: "leaving as", up: "moving up to" };

const moveSlide = (item) => {
  if (!item) return null;
  const isHeadline = item.kind === "news";
  return {
    tab: "Leadership",
    team: item.team,
    eyebrow: `${item.team.name}, ${item.isMonthOnly ? monthName(item.date) : itemDate(item, false)}`,
    title: isHeadline ? item.title : `${item.title}: ${MOVE_VERBS[item.kind]} ${item.role}`,
    text: isHeadline ? item.text : `${item.text}.`,
    link: "#moves",
    action: "Leadership Changes",
  };
};

const topStories = () => {
  const [newestMove] = moveFeed();
  return [leaderSlide(), shareSlide(), newsSlide(newestMove), moveSlide(newestMove)].filter(Boolean);
};

const slideDetail = ({ numbers, text }) => {
  if (numbers) {
    return html`<dl class="hero-stats">
      ${numbers.map(
        ([label, value]) =>
          html`<div>
            <dt>${label}</dt>
            <dd>${value}</dd>
          </div>`,
      )}
    </dl>`;
  }
  return text ? html`<p class="hero-subtitle">${text}</p>` : "";
};

let currentSlide = 0;

const slideMarkup = (slide, index) => {
  const isShown = index === currentSlide;
  const { team, title, link, isOutside } = slide;
  return html`<div
    class="hero slide ${team.palette.isLight ? "light" : ""} ${isShown ? "on" : ""}"
    ${isShown ? "" : "inert"}
    style="${teamColors(team)}"
  >
    <div class="hero-art">${bannerArt(team)}</div>
    <div class="hero-text">
      <p class="eyebrow">${slide.eyebrow}</p>
      <h2 class="display hero-title ${title.length > 52 ? "long" : ""}">${title}</h2>
      ${slideDetail(slide)}<a
        class="hero-button"
        href="${link}"
        ${isOutside ? html`target="_blank" rel="noopener"` : ""}
        >${slide.action}</a
      >
    </div>
  </div>`;
};

const storyBand = () => {
  const stories = topStories();
  if (currentSlide >= stories.length) currentSlide = 0;
  return html`<section class="hero-stage" aria-label="Top stories">
    <h1 class="visually-hidden">Finance League</h1>
    ${stories.map(slideMarkup)}
    <div class="slide-bar">
      <div role="group" aria-label="Stories">
        ${stories.map(
          ({ tab }, index) =>
            html`<button data-slide="${index}" aria-pressed="${index === currentSlide}">
              <span>${tab}</span><i></i>
            </button>`,
        )}
      </div>
      <button
        class="slide-pause"
        data-pause-slides
        aria-pressed="${ui.slidesPaused}"
        aria-label="${ui.slidesPaused ? "Play" : "Pause"} the stories"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path class="pause-shape" d="M5 3v10M11 3v10" stroke="currentColor" stroke-width="2.4" />
          <path class="play-shape" d="M5 3l8 5-8 5z" fill="currentColor" />
        </svg>
      </button>
    </div>
  </section>`;
};

// ---- Upcoming earnings ----

const REPORTS_SHOWN = 5; // narrower screens hide the last ones

const earningsStrip = () => {
  const reports = waitingReports().slice(0, REPORTS_SHOWN);
  if (!reports.length) return "";
  const item = ({ team: slug, day }) => {
    const team = teamBySlug(slug);
    return html`<li>
      <a href="#${slug}"
        >${crest(team)}<span><b>${team.name}</b><time datetime="${day}">${weekdayDate(day)}</time></span></a
      >
    </li>`;
  };
  return html`<section class="earnings-strip" aria-labelledby="earnings-title">
    <header>
      <h2 class="display" id="earnings-title">Upcoming Earnings</h2>
      <a href="#play-gameday">Full Calendar</a>
    </header>
    <ol>
      ${reports.map(item)}
    </ol>
  </section>`;
};

// ---- Standings: the top of the table and the bottom two ----

const standingsRace = () => {
  const margins = rankedTeams.map((team) => team.stats.margin);
  const [most, least] = [Math.max(0, ...margins), Math.abs(Math.min(0, ...margins))];
  const zero = (100 * least) / (most + least || 1); // where the zero line sits, in percent
  const row = (team) => {
    const { margin } = team.stats;
    const isBelow = margin < 0;
    const width = (100 * Math.abs(margin)) / (most + least || 1);
    const side = isBelow ? `right:${(100 - zero).toFixed(2)}%` : `left:${zero.toFixed(2)}%`;
    return html`<li>
      <a href="#${team.slug}" style="${teamColors(team)}"
        ><span class="place">${team.rank}</span>${crest(team, "small")}<span class="row-name"
          >${team.name}${adjustmentTag(team)}</span
        ><span class="race-track"
          ><i data-grow-to="${width.toFixed(2)}" style="${side}"></i
          ><b style="left:${zero.toFixed(2)}%"></b></span
        ><span class="row-growth ${toneClass(margin)}">${formatPoints(margin)}</span></a
      >
    </li>`;
  };
  return html`<ol class="race">
    ${rankedTeams.slice(0, TOP_SHOWN).map(row)}
    <li class="gap" aria-hidden="true"></li>
    ${rankedTeams.slice(-BOTTOM_SHOWN).map(row)}
  </ol>`;
};

// ---- Playoffs and conferences ----

const playoffsPreview = () => {
  const bracket = bracketFor(currentSeason);
  if (!bracket) return "";
  const { champion, rounds } = bracket;
  const [final] = rounds.at(-1);
  const row = ({ team, seed }, place) =>
    html`<li>
      <a href="#${team.slug}"><i>${seed}</i>${crest(team, "small")}<b>${team.name}</b><em>${place}</em></a>
    </li>`;
  return html`<section>
    <div class="section-header">
      <h2 class="display">Playoffs</h2>
      <a href="#playoffs">Full Bracket</a>
    </div>
    <a class="champion-card" href="#playoffs" style="${teamColors(champion.team)}"
      ><span class="hero-art">${bannerArt(champion.team, false)}</span
      ><b class="display">${champion.team.name}</b><small>${currentSeason} Champion</small></a
    >
    <ol class="playoff-list">
      ${row(final.loser, "Final")}${rounds.at(-2).map((game) => row(game.loser, "Semifinal"))}
    </ol>
  </section>`;
};

const conferenceTile = (conference) => {
  const { slug, name, division, ranked, typicalGrowth } = conference;
  const unranked = ranked.length > 2 ? "Varies" : "Private";
  return html`<a href="#${slug}" style="${divisionColor(division)}"
    ><span class="conference-icon">${conferenceIcon(conference)}</span><b>${name}</b
    ><em class="${toneClass(typicalGrowth)}"
      >${typicalGrowth === null ? unranked : formatPercent(typicalGrowth)}</em
    ></a
  >`;
};

export const homePage = () =>
  html`${storyBand()} ${earningsStrip()}
    <div class="split">
      <section>
        <div class="section-header">
          <h2 class="display">Standings</h2>
          <a href="#standings">Full Standings</a>
        </div>
        <p class="tags"><span>Growth Vs Conference Median</span></p>
        ${standingsRace()}
      </section>
      <section>
        <div class="section-header">
          <h2 class="display">The Wire</h2>
          <a href="#wire">See All</a>
        </div>
        <ul class="feed tight">
          ${topFeed(5).map((item) => feedRow(item, false))}
        </ul>
      </section>
    </div>
    <div class="front-row">${playoffsPreview()}${marketBand()}</div>
    <section class="band conference-tiles">
      <div class="section-header">
        <h2 class="display">Conferences</h2>
        <a href="#standings" data-open-view="confs">View All</a>
      </div>
      <div class="tile-grid">${conferences.map(conferenceTile)}</div>
    </section>`;

// ---- Moving through the stories ----

const SLIDE_TIME = 8000;

const showSlide = (index) => {
  currentSlide = index;
  findAll(".hero-stage .hero").forEach((slide, position) => {
    slide.classList.toggle("on", position === index);
    slide.inert = position !== index;
  });
  findAll("[data-slide]").forEach((tab, position) => tab.setAttribute("aria-pressed", position === index));
};

const pauseSlides = (isPaused) => {
  ui.slidesPaused = isPaused;
  const button = find("[data-pause-slides]");
  button.setAttribute("aria-pressed", isPaused);
  button.setAttribute("aria-label", `${isPaused ? "Play" : "Pause"} the stories`);
};

/** Moves to the next story now and then, but never while someone is reading or using one. */
export const startSlideshow = () => {
  setInterval(() => {
    const band = find(".hero-stage");
    const isBusy = ui.slidesPaused || reducedMotion.matches || document.hidden;
    if (!band || isBusy || band.matches(":hover, :focus-within")) return;
    showSlide((currentSlide + 1) % findAll(".hero", band).length);
  }, SLIDE_TIME);
};

export const homeClicks = {
  "[data-slide]": (button) => {
    showSlide(Number(button.dataset.slide));
    pauseSlides(true);
  },
  "[data-pause-slides]": () => pauseSlides(!ui.slidesPaused),
};
