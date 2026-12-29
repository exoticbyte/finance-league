// What the lower layers may ask of the page. Prices and games need things redrawn,
// but importing the router from here would tie every module to every other one.
// Instead they call these, and main.js plugs in the real versions at startup.
const notConnected = () => {};

export const page = {
  /** New data arrived: redraw soon, unless the visitor is in the middle of something. */
  refresh: notConnected,

  /** Open the current address again, from the top. */
  reopen: notConnected,

  /** Redraw now without moving. With a selector, that element stays put and gets the focus. */
  redraw: notConnected,

  /** The same, but only when a game or the profile is on screen. */
  redrawPlay: notConnected,

  /** Quotes changed. Receives [team, previousQuote] pairs. */
  quotesArrived: notConnected,

  /** The price connection changed state, such as running out of lookups. */
  quoteStatusChanged: notConnected,

  /** The balance or the club changed. Pass true to draw attention to it. */
  profileChanged: notConnected,

  /** A short message in the corner. The tone is "good" or "bad". */
  notify: notConnected,

  /** The visitor reached a new level. */
  promoted: notConnected,
};
