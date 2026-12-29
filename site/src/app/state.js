// Shared state, in small named stores. A page reads from these and calls its
// own redraw afterwards; nothing here touches the document.

export const WIRE_PAGE_SIZE = innerWidth < 700 ? 7 : 14;

/** A standings filter that lets every team through. See pages/screener.js. */
export const emptyFilter = () => ({
  ranges: {}, // measure -> [lowest, highest], where null is open
  conferences: [], // slugs, or none for all
});

/** What arrives after the page has opened: headlines, the database, web checks. */
export const live = {
  headlines: [],
  newsStatus: "wait", // "wait" | "ready" | "error"
  database: null,
  webSearch: null,
  checkingSlug: "", // the team whose news is being checked right now
  webChecks: {}, // slug -> the result of the last check
};

/** What the visitor has open, picked or typed. */
export const ui = {
  // Navigation
  openTeam: "",
  teamTab: "over",
  profileTab: "over",
  activeGame: "",
  sidebar: { conference: "", search: "", order: "growth", followedOnly: false },

  // Home
  slidesPaused: false,
  visibleDivision: 0,

  // Standings and conferences
  sortOrder: ["margin", -1],
  standingsView: "teams",
  showAllRows: false,
  conferenceView: "score",
  selectedMetric: "all",
  showAdjusted: false,

  // Team pages
  selectedQuarter: null,
  jobLevel: "Any",
  jobQuery: "",
  jobResults: {},
  jobSearchSlug: "",

  // Compare
  matchup: [],
  pickingSide: 0,

  // The Wire
  wireFilter: "all",
  wireLimit: WIRE_PAGE_SIZE,
  followedOnly: false,

  // Screener
  filter: emptyFilter(),

  // Play
  callKind: "px",
  deskConference: "bigbanks",
  openSpot: "",
  introStep: 0,
};
