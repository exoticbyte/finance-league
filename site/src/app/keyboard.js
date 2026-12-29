import { find } from "../lib/dom.js";
import { navigate } from "../lib/navigation.js";
import { PAGE_COMMANDS } from "./search/commands.js";
import { openSearch } from "./search/index.js";

// Shortcuts: / or Ctrl K searches, and G then a letter opens a page.
const SECOND_KEY_TIME = 1200;
let pressedG = 0;

const isBusy = (event) => event.target.matches?.("input, select, textarea") || !!find("dialog[open]");

const handleShortcut = (event) => {
  const key = event.key.toLowerCase();
  const isSearchKey = (key === "k" && (event.metaKey || event.ctrlKey)) || (key === "/" && !isBusy(event));
  if (isSearchKey) {
    event.preventDefault();
    openSearch();
    return;
  }
  if (isBusy(event) || event.metaKey || event.ctrlKey || event.altKey) return;
  if (Date.now() - pressedG < SECOND_KEY_TIME) {
    pressedG = 0;
    const page = PAGE_COMMANDS.find(([, , shortcut]) => shortcut === key);
    if (!page) return;
    event.preventDefault();
    navigate(page[1]);
  } else if (key === "g") {
    pressedG = Date.now();
  }
};

export const startKeyboard = () => addEventListener("keydown", handleShortcut);
