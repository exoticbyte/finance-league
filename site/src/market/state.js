/** Share prices, and the state of the connection they come through. */
export const market = {
  quotes: {}, // ticker -> { price, change (percent), low, high (past year), quotedAt, receivedAt }
  closingPrices: {}, // ticker -> [[day, close], ...], oldest first
  connector: null,
  status: "wait", // "wait" | "ok" | "spent" | "off" | "error" | a reason from the connection
  isOpen: false,
  isFetching: false,
  showPrices: false,
  jumpToPrices: false,

  // Staying inside the data plan
  plan: { min: 8, day: 800, at: 0 }, // lookups per minute, per day, and when that was checked
  creditsUsed: { d: "", n: 0 }, // the day, and how many lookups it has used
  retryAt: 0,
  failures: 0,
  skippedTickers: {}, // ticker -> times the provider had no usable price for it
  closingPricesQueued: false, // closing prices are waiting for lookups, so live prices pause
  closingPricesError: "",
};
