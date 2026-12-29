import { ui } from "../../app/state.js";
import { conferenceBySlug, teamBySlug, teams } from "../../data/league.js";
import { rankedTeams } from "../../data/ranking.js";
import { session } from "../../games/state.js";
import { find } from "../../lib/dom.js";
import { changeChip, formatPoints, toneClass } from "../../lib/format.js";
import { html, render } from "../../lib/html.js";
import { page } from "../../lib/page.js";
import { save } from "../../lib/storage.js";
import { accountButtons } from "../../ui/account-tag.js";
import { crest } from "../../ui/crest.js";
import { BRAND_MARK } from "../../ui/icons.js";
import { perkTable } from "./perks.js";

const introDialog = find("#intro");

const FAMOUS_TEAMS = [
  "jpmorgan",
  "goldman-sachs",
  "visa",
  "robinhood",
  "coinbase",
  "blackrock",
  "american-express",
  "berkshire",
  "paypal",
  "schwab",
  "citadel",
  "deloitte",
];

const FEATURES = [
  ["Standings", "Ranked by growth"],
  ["Playoffs", "Top 16 each quarter"],
  ["Companies", "Financials and history"],
  ["Games", "Earnings and markets"],
];

const EXAMPLES = ["goldman-sachs", "robinhood", "visa"];

const rankingKey = (team) => {
  const conference = conferenceBySlug(team.conference).name;
  return [
    [`#${team.rank}`, `League rank, out of ${rankedTeams.length}`],
    [
      html`<span class="${toneClass(team.stats.margin)}">${formatPoints(team.stats.margin)}</span>`,
      `Annual revenue growth minus the ${conference} median`,
    ],
    [html`<i class="result-letter W">W</i>`, "Win: revenue above the prior quarter"],
    [html`<i class="result-letter L">L</i>`, "Loss: revenue flat or below the prior quarter"],
  ];
};

const INTRO_STEPS = [
  () =>
    html`<h2 class="display" id="intro-title">${BRAND_MARK}Finance League</h2>
      <p class="intro-lead">Revenue rankings for ${teams.length} finance companies</p>
      <div class="intro-crests" aria-hidden="true">
        <div>
          ${[0, 1].map(() => rankedTeams.slice(0, 14).map((team) => html`<span>${crest(team, "small")}<b>${team.name}</b>${changeChip(team.stats.yearGrowth)}</span>`))}
        </div>
      </div>
      <ul class="intro-features">
        ${FEATURES.map(([name, detail]) => html`<li><b class="display">${name}</b><small>${detail}</small></li>`)}
      </ul>`,
  () => {
    const team = rankedTeams.find(({ slug }) => EXAMPLES.includes(slug)) || rankedTeams[0];
    return html`<h2 class="display" id="intro-title">How Rankings Work</h2>
      <div class="intro-example">
        <span class="display example-place">${team.rank}</span>${crest(team)}<span
          ><b>${team.name}</b><small>${conferenceBySlug(team.conference).name}</small></span
        ><span class="display example-margin ${toneClass(team.stats.margin)}"
          >${formatPoints(team.stats.margin)}</span
        >
      </div>
      <dl class="intro-key">
        ${rankingKey(team).map(
          ([sign, meaning]) =>
            html`<div>
              <dt class="display">${sign}</dt>
              <dd>${meaning}</dd>
            </div>`,
        )}
      </dl>`;
  },
  () =>
    html`<h2 class="display" id="intro-title">Follow Companies</h2>
      <div class="intro-teams">
        ${FAMOUS_TEAMS.map(teamBySlug)
          .filter(Boolean)
          .map(
            (team) =>
              html`<button data-follow="${team.slug}" aria-pressed="${session.followed.has(team.slug)}">
                ${crest(team)}<span>${team.name}</span>
              </button>`,
          )}
      </div>`,
  () =>
    html`<h2 class="display" id="intro-title">${session.profile.m ? "Your Account" : "Create an Account"}</h2>
      ${perkTable()}${session.profile.m ? "" : accountButtons()}`,
];

const renderIntro = () => {
  render(find("#intro-body"), INTRO_STEPS[ui.introStep]());
  render(
    find("#intro-dots"),
    INTRO_STEPS.map((_, i) => html`<i class="${i === ui.introStep ? "on" : ""}"></i>`),
  );
  find("[data-intro-back]").hidden = !ui.introStep;
  find("[data-intro-skip]").hidden = ui.introStep === INTRO_STEPS.length - 1;
  find("[data-intro-next]").textContent =
    ui.introStep === INTRO_STEPS.length - 1 ? (session.profile.m ? "Done" : "Continue as Guest") : "Next";
  find("#intro-body").scrollTop = 0;
  find("#intro-status").textContent = `Step ${ui.introStep + 1} of ${INTRO_STEPS.length}`;
};

export const openIntro = () => {
  ui.introStep = 0;
  renderIntro();
  introDialog.showModal();
  save("sawIntro", 1);
  find("[data-intro-next]").focus();
};

const step = (count) => {
  if (ui.introStep + count >= INTRO_STEPS.length) {
    introDialog.close();
    return;
  }
  ui.introStep += count;
  renderIntro();
  find(ui.introStep && count < 0 ? "[data-intro-back]" : "[data-intro-next]").focus();
};

export const introClicks = {
  "[data-open-intro]": (link, event) => {
    event.preventDefault();
    openIntro();
  },
  "[data-intro-skip]": () => introDialog.close(),
  "[data-intro-back]": () => step(-1),
  "[data-intro-next]": () => step(1),
};

export const startIntro = () =>
  introDialog.addEventListener("close", () => {
    if (session.followed.size) page.redraw(); // teams may have been picked in the tour
  });
