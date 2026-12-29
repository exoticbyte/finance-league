import { findAll, reducedMotion } from "../lib/dom.js";
import { formatMoney } from "../lib/format.js";

/** Bars start at zero and grow to the width in data-grow-to. */
export const showBars = () => {
  for (const bar of findAll("[data-grow-to]")) bar.style.width = `${bar.dataset.growTo}%`;
};

// Two frames: the first draws the bars at zero, the second starts them moving.
export const growBars = () => requestAnimationFrame(() => requestAnimationFrame(showBars));

const COUNT_TIME = 750;

const countTo = (element) => {
  const target = Number(element.dataset.count);
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - start) / COUNT_TIME);
    element.textContent = formatMoney(target * (1 - (1 - progress) ** 3));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

/** Large numbers count up to their value. */
export const countUp = () => {
  if (!reducedMotion.matches) findAll("[data-count]").forEach(countTo);
};
