import { page } from "./page.js";

// Addresses. Every screen has its own #hash, so links, Back and bookmarks all work.
/** The current address without the #, such as "jpmorgan" or "play-calls". */
export const currentRoute = () => location.hash.slice(1) || "home";

export const navigate = (hash) => {
  if (location.hash === hash) page.reopen();
  else location.hash = hash;
};
