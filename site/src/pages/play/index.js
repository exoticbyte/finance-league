import { ui } from "../../app/state.js";
import { countdownLabel, upcomingReports } from "../../data/schedule.js";
import { openCalls } from "../../games/calls.js";
import { refreshFive, scoreFive } from "../../games/five.js";
import { canClaim, claimAmount, claimDailyPay, clubName, levelIndex } from "../../games/profile.js";
import { DAILY_PAY, FIVE_SPOTS, LEVELS, STREAK_BONUS } from "../../games/rules.js";
import { settlePrices } from "../../games/settlement.js";
import { session } from "../../games/state.js";
import { isPublicSite } from "../../lib/environment.js";
import { formatCount, ordinal, plural } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { page } from "../../lib/page.js";
import { pricesUnavailable } from "../../market/quotes.js";
import { market } from "../../market/state.js";
import { accountButtons } from "../../ui/account-tag.js";
import { clubCrest, clubInitials } from "../../ui/club-crest.js";
import { COIN_ICON, TROPHY_PATHS } from "../../ui/icons.js";
import { callRow, tradingDesk } from "./desk.js";
import { fantasyFive, weekProgress, weekTable } from "./five.js";
import { GAME_ART } from "./game-art.js";
import { gameDay } from "./game-day.js";
import { leaderboard, myPlace } from "./leaderboard.js";
import { profilePage } from "./profile.js";

// Play: the lobby, and the frame each game sits in.
const gameDayStatus = () => {
  const reports = upcomingReports();
  return reports.length
    ? `${countdownLabel(reports[0].day)} · ${plural(reports.length, "Team")}`
    : "Season Complete";
};

const fiveStatus = () => {
  const { five, draft } = session.profile;
  if (!five) return `${FIVE_SPOTS.filter(([spot]) => draft[spot]).length} of 5 Selected`;
  const score = scoreFive(five);
  return score?.full && (score.days || score.live) ? `${ordinal(score.place)} Place` : "Lineup Set";
};

const deskStatus = () => {
  const open = openCalls().length;
  return open ? plural(open, "Open Position") : "No Open Positions";
};

// The ones with a pitch get a card in the lobby.
const GAMES = {
  gameday: {
    name: "Earnings Picks",
    view: gameDay,
    pitch: () => "Over or Under on Quarterly Revenue",
    status: gameDayStatus,
  },
  five: {
    name: "Fantasy Five",
    view: fantasyFive,
    pitch: () => "Weekly Five-Stock Contest",
    status: fiveStatus,
    isOpen: () => !pricesUnavailable() || !!session.profile.five,
  },
  calls: {
    name: "Trading Desk",
    view: tradingDesk,
    pitch: () => (pricesUnavailable() ? "Revenue Positions" : "Daily Long and Short Positions"),
    status: deskStatus,
  },
  rankings: { name: "Leaderboard", view: leaderboard, isOpen: () => !isPublicSite, isShared: !isPublicSite },
};

const openGames = () => Object.entries(GAMES).filter(([, game]) => !game.isOpen || game.isOpen());

export const gameTitle = (key) => (key === "profile" ? "Profile" : GAMES[key]?.name || "Play");

const playTabs = () =>
  html`<nav class="league-tabs" aria-label="Play">
    ${[["", { name: "Lobby" }], ...openGames()].map(
      ([key, { name }]) =>
        html`<a href="#play${key ? `-${key}` : ""}" ${ui.activeGame === key ? html`aria-current="page"` : ""}
          >${name}</a
        >`,
    )}
  </nav>`;

// ---- The lobby ----

const memberStatus = () => {
  const level = levelIndex();
  const [name, from] = LEVELS[level];
  const next = LEVELS[level + 1];
  const filled = next ? Math.max(3, (100 * (session.profile.won - from)) / (next[1] - from)) : 100;
  return html`<p>
      ${name}${next ? html`<span>${formatCount(next[1] - session.profile.won)} to ${next[0]}</span>` : ""}
    </p>
    <i class="level-bar"><b style="width:${filled.toFixed(1)}%"></b></i>`;
};

const nextPay = () =>
  session.profile.m ? DAILY_PAY + STREAK_BONUS * Math.min(5, session.profile.run) : DAILY_PAY;

const clubBar = () =>
  html`<section class="club-bar" aria-label="Account">
    <a class="club-link" href="#play-profile" aria-label="${clubInitials()}, open your profile"
      >${clubCrest()}</a
    >
    <div class="club-name">
      <h2 class="display"><a href="#play-profile">${clubName()}</a></h2>
      ${session.profile.m ? memberStatus() : accountButtons("small")}
    </div>
    <div class="club-coins">
      <p class="display">${COIN_ICON}${formatCount(session.profile.coins)}</p>
      ${
        canClaim()
          ? html`<button class="button primary" data-claim>Daily Bonus, +${claimAmount()}</button>`
          : html`<small>Next Bonus ${nextPay()}</small>`
      }
    </div>
  </section>`;

const gameCard = ([key, game]) =>
  html`<li>
    <a href="#play-${key}"
      ><span class="game-art">${GAME_ART[key]()}</span
      ><span class="game-text"><b class="display">${game.name}</b><span>${game.pitch()}</span></span
      ><em>${game.status()}</em></a
    >
  </li>`;

const leaderboardLink = () => {
  const place = myPlace();
  return html`<a class="leaderboard-link" href="#play-rankings"
    ><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${TROPHY_PATHS.cup}" /></svg
    ><span><b class="display">Leaderboard</b><small>Career Profit, All Games</small></span
    ><em>${place ? `${ordinal(place)} Place` : "Not Ranked"}</em></a
  >`;
};

const runningGames = () => {
  const calls = openCalls();
  const { five } = session.profile;
  if (!calls.length && !five) return "";
  const score = five && scoreFive(five);
  return html`<div class="call-slip">
    ${
      calls.length
        ? html`<section>
            <h2 class="heading">Open Positions</h2>
            <ul class="call-list">
              ${calls.slice(0, 6).map(callRow)}
            </ul>
          </section>`
        : ""
    }
    ${
      five
        ? html`<section>
            <h2 class="heading">Fantasy Five<span>${weekProgress(five, score)}</span></h2>
            ${weekTable(score)}
          </section>`
        : ""
    }
  </div>`;
};

const lobby = () =>
  html`<div class="page play-page">
    ${playTabs()}
    <h1 class="visually-hidden">Play</h1>
    ${clubBar()}
    <h2 class="display games-title">Games</h2>
    <ul class="games">
      ${openGames()
        .filter(([, game]) => game.pitch)
        .map(gameCard)}
    </ul>
    ${isPublicSite ? "" : leaderboardLink()} ${runningGames()}
  </div>`;

export const playPage = () => {
  if (ui.activeGame === "profile") {
    return html`<div class="page play-page"><div id="game">${profilePage()}</div></div>`;
  }
  const game = Object.hasOwn(GAMES, ui.activeGame) ? GAMES[ui.activeGame] : null;
  if (!game || game.isShared === false) return lobby();
  return html`<div class="page play-page">
    ${playTabs()}
    <div class="page-header play-header"><h1 class="display">${game.name}</h1></div>
    <div id="game">${game.view()}</div>
  </div>`;
};

/** A visit to Play is a good moment to settle anything that has come due. */
export const mountPlay = () => {
  if (!market.connector) return;
  settlePrices();
  refreshFive();
};

export const playClicks = {
  "[data-claim]": () => {
    claimDailyPay();
    page.redraw(".club-link");
  },
};
