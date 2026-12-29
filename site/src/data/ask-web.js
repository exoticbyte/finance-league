import { live } from "../app/state.js";
import { bareUrl } from "./links.js";

// Searches the web and reads the answer as a list. Only links that really
// came back from the search are kept, so an invented address can't reach the page.
const ERRORS = {
  rate_limited: "Too many searches for now. Give it a few minutes.",
  not_granted: "The search needs your permission. Press the button again to allow it.",
};

export const searchErrorText = (error) =>
  ERRORS[error?.code] || "The search didn’t come back. Try again in a moment.";

export const askWebForList = async (question) => {
  const answer = await live.webSearch(question, { webSearch: true, cache: false, modelTier: "default" });
  const [json = "[]"] = answer.text.match(/\[[\s\S]*\]/) || [];
  const items = JSON.parse(json);
  const found = new Set((answer.sources || []).map((source) => bareUrl(source.url)));
  return (Array.isArray(items) ? items : []).filter((item) => found.has(bareUrl(item?.url)));
};
