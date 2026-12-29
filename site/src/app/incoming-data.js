import { teamBySlug } from "../data/league.js";
import { UPDATES } from "../data/live-updates.js";
import { buildWire, cleanNews } from "../data/news.js";
import { restoreClosingPrices } from "../games/five.js";
import { receiveCloudProfile, receiveClubs, repairProfile, sendProfileIfNewer } from "../games/profile.js";
import { settleEarnings, settleEverything } from "../games/settlement.js";
import { session } from "../games/state.js";
import { page } from "../lib/page.js";
import { reportProblem } from "../lib/report.js";
import { load, save } from "../lib/storage.js";
import { startQuotes } from "../market/quote-updates.js";
import { market } from "../market/state.js";
import { buildSearchIndex } from "./search/find.js";
import { live } from "./state.js";
import { renderDataStamp } from "./ticker.js";

// Where new data comes in: what this browser saved last time, then either the
// shared database or, on the public site, a file published next to the page.
const NEWS_TIMEOUT = 10_000;
const PUBLIC_REFRESH = 5 * 60_000;
const SAVED_HEADLINES = 400;

// ---- Saved by this browser ----

const rowsOf = (value) => (Array.isArray(value) ? value : []);

export const restoreSavedData = () => {
  for (const [name, apply] of Object.entries(UPDATES)) apply(rowsOf(load(name)));
  live.headlines = cleanNews(rowsOf(load("headlines")));
  if (live.headlines.length) live.newsStatus = "ready";

  session.followed = new Set(rowsOf(load("followed")).filter(teamBySlug));
  session.profile = repairProfile(load("profile")) || session.profile;
  if (!session.profile.m) session.savedElsewhere = repairProfile(load("loggedOut"));
  restoreClosingPrices();

  const saved = load("quotes");
  if (saved?.px) {
    market.quotes = saved.px;
    market.plan = { ...market.plan, ...saved.plan };
    market.creditsUsed = saved.used || market.creditsUsed;
  }
};

const showNewData = () => {
  buildWire();
  buildSearchIndex();
  renderDataStamp();
  page.refresh();
};

// ---- The shared database ----

const watch = (name, receive) =>
  live.database.collection(name).onSnapshot(
    (snapshot) => {
      const isEmptyCache = snapshot.metadata?.fromCache && !snapshot.docs.length;
      if (!isEmptyCache) receive(snapshot);
    },
    (error) => {
      reportProblem(`lost the connection to ${name}`, error);
      if (name === "headlines") finishNews(live.headlines.length ? "ready" : "error");
    },
  );

const receiveUpdate = (name) => (snapshot) => {
  const rows = snapshot.docs.map((entry) => entry.data() || {});
  if (!rows.length) return;
  UPDATES[name](rows);
  save(name, rows);
  if (name === "results") settleEarnings();
  showNewData();
};

const finishNews = (status) => {
  live.newsStatus = status;
  page.refresh();
};

const newsKey = (headlines) =>
  JSON.stringify(headlines.map(({ id, date, title, url }) => [id, date, title, url]));

const receiveHeadlines = (snapshot) => {
  const rows = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
  const headlines = cleanNews(rows);
  const isSame = newsKey(headlines) === newsKey(live.headlines);
  if (isSame && live.newsStatus === "ready") return;
  live.headlines = headlines;
  save("headlines", rows.slice(0, SAVED_HEADLINES));
  finishNews("ready");
};

const connectDatabase = async (host) => {
  live.database = await host.use("db");
  if (!live.database) {
    finishNews(live.headlines.length ? "ready" : "off");
    return;
  }
  for (const name of Object.keys(UPDATES)) watch(name, receiveUpdate(name));
  watch("headlines", receiveHeadlines);
  setTimeout(() => {
    if (live.newsStatus === "wait") finishNews("error");
  }, NEWS_TIMEOUT);
};

const connectAccount = async (host) => {
  if (!live.database) return;
  const user = await host.use("user");
  const id = await user?.id?.();
  if (!id) return;
  session.userId = id;
  watch("clubs", receiveClubs);
  const club = live.database.doc(`data/users/${id}/club`);
  const saved = await club.get();
  if (!saved.exists && saved.metadata?.fromCache) return; // offline: don't mistake it for a new account
  session.cloudDoc = club;
  const data = saved.exists ? saved.data() : null;
  if (data && receiveCloudProfile(data)) {
    page.profileChanged();
    page.refresh();
  } else {
    sendProfileIfNewer(data?.at);
  }
};

const connectWebSearch = async (host) => {
  const sample = await host.use("sample");
  const limits = await sample?.limits?.();
  if (!limits?.webSearch) return;
  live.webSearch = sample;
  page.refresh();
};

const connectPrices = async (host) => {
  market.connector = await host.use("mcp");
  if (!market.connector) {
    market.status = "off";
    return;
  }
  page.refresh();
  startQuotes();
  setTimeout(settleEverything, 4000);
};

/** Every connection is optional. One that fails is reported and the rest carry on. */
export const connectSharedData = async (host) => {
  const connect = (name, start) =>
    start(host).catch((error) => reportProblem(`could not connect ${name}`, error));
  connect("web search", connectWebSearch);
  connect("share prices", connectPrices);
  await connect("the database", connectDatabase);
  if (live.newsStatus === "wait" && !live.database) finishNews("error");
  await connect("the account", connectAccount);
};

// ---- The public site ----

const fetchPublicData = async () => {
  try {
    const response = await fetch("live.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`live.json answered ${response.status}`);
    const data = await response.json();
    for (const [name, apply] of Object.entries(UPDATES)) apply(rowsOf(data[name]));
    live.headlines = cleanNews(rowsOf(data.headlines));
    live.newsStatus = "ready";
    settleEarnings();
    showNewData();
  } catch (error) {
    reportProblem("the latest data did not load", error);
    if (live.newsStatus === "wait") finishNews(live.headlines.length ? "ready" : "off");
  }
};

// TradingView's free ticker carries its own credit, so the public site can show prices.
const loadPriceWidget = () => {
  const script = document.createElement("script");
  script.type = "module";
  script.src = "https://www.tradingview-widget.com/w/en/tv-ticker-tape.js";
  script.onerror = () => document.documentElement.classList.add("no-outside-chart");
  document.head.append(script);
};

export const startPublicSite = () => {
  market.status = "off";
  loadPriceWidget();
  fetchPublicData();
  setInterval(fetchPublicData, PUBLIC_REFRESH);
};
