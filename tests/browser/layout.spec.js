// Looks for the things that make a page feel broken: text on top of text, words cut short,
// choices out of view, and anything wider than the screen.
import { expect, test, visit } from "./support.js";

const ROUTES = [
  "home", "standings", "playoffs", "compare", "wire", "following", "about", "play", "play-gameday", "play-five",
  "play-calls", "play-rankings", "play-profile", "bigbanks", "hedge", "jpmorgan", "global-payments", "citadel", "coinbase",
]; // prettier-ignore
const TABS = ["about", "office", "jobs", "news"];
const WIDTHS = [320, 375, 768, 1024, 1280, 1680];

const findCollisions = () => {
  const collisions = [];
  const range = document.createRange();
  const words = [];
  const walker = document.createTreeWalker(document.querySelector("#main"), NodeFilter.SHOW_TEXT);
  const isVisible = { opacityProperty: true, visibilityProperty: true };
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement;
    if (!node.textContent.trim() || parent.closest(".visually-hidden, svg, select")) continue;
    if (!parent.checkVisibility(isVisible)) continue;
    // Text scrolled out of a box isn't on screen, and floating headers cover things on purpose.
    let [left, right, top, bottom] = [-Infinity, Infinity, -Infinity, Infinity];
    let isFloating = false;
    for (let box = parent; box !== document.body; box = box.parentElement) {
      const { overflowX, overflowY, position } = getComputedStyle(box);
      isFloating ||= position === "sticky" || position === "fixed";
      if (overflowX === "visible" && overflowY === "visible") continue;
      const edges = box.getBoundingClientRect();
      [left, right] = [Math.max(left, edges.left), Math.min(right, edges.right)];
      [top, bottom] = [Math.max(top, edges.top), Math.min(bottom, edges.bottom)];
    }
    if (isFloating) continue;
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) {
      const word = {
        parent,
        text: node.textContent.trim().slice(0, 30),
        left: Math.max(left, line.left),
        right: Math.min(right, line.right),
        // Letters fill about the middle half of a line's height.
        top: Math.max(top, line.top + line.height * 0.22),
        bottom: Math.min(bottom, line.bottom - line.height * 0.22),
      };
      if (word.right - word.left > 2 && word.bottom - word.top > 3) words.push(word);
    }
  }
  words.sort((a, b) => a.top - b.top);
  words.forEach((word, index) => {
    for (let next = index + 1; next < words.length && words[next].top < word.bottom; next++) {
      const other = words[next];
      const overlapX = Math.min(word.right, other.right) - Math.max(word.left, other.left);
      const overlapY = Math.min(word.bottom, other.bottom) - other.top;
      if (overlapX > 2 && overlapY > 2 && word.parent !== other.parent) {
        collisions.push(`"${word.text}" is on top of "${other.text}"`);
      }
    }
  });
  for (const element of document.querySelectorAll("#main *")) {
    if (!element.checkVisibility() || element.scrollWidth <= element.clientWidth + 1) continue;
    const name = element.textContent.trim().slice(0, 30);
    if (getComputedStyle(element).textOverflow === "ellipsis") collisions.push(`"${name}" is cut short`);
    else if (element.matches(".segmented")) collisions.push(`"${name}" hides some of its choices`);
  }
  for (const field of document.querySelectorAll(
    '#main :is(input:not([type="checkbox"]), select, textarea)',
  )) {
    const isTooSmall = innerWidth <= 760 && parseFloat(getComputedStyle(field).fontSize) < 16;
    if (isTooSmall && field.checkVisibility()) collisions.push(`#${field.id} makes an iPhone zoom in`);
  }
  const excess = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (excess > 1) collisions.push(`the page is ${excess}px wider than the screen`);
  return collisions;
};

test.use({ saved: { club: true, quotes: true } });

for (const width of WIDTHS) {
  test(`nothing overlaps or runs off the screen at ${width}px`, async ({ site }) => {
    test.slow();
    await site.setViewportSize({ width, height: 900 });
    for (const route of ROUTES) {
      await visit(site, route);
      expect(await site.evaluate(findCollisions), route).toEqual([]);
      if (!(await site.locator("#tab-about").count())) continue;
      for (const tab of TABS) {
        await site.locator(`#tab-${tab}`).click();
        expect(await site.evaluate(findCollisions), `${route}, ${tab}`).toEqual([]);
      }
    }
  });
}
