// One click listener for the whole page. Each page lists what it handles as
// { selector: handler }, and the first selector that matches wins.

/** Return this from a handler to let later handlers, or the link itself, run too. */
export const KEEP_GOING = Symbol("keep going");

export const listenForClicks = (handlers) => {
  document.addEventListener("click", (event) => {
    for (const [selector, handle] of Object.entries(handlers)) {
      const target = event.target.closest(selector);
      if (target && handle(target, event) !== KEEP_GOING) return;
    }
  });
};
