import { divisionColor } from "../../data/league.js";
import { recentSeasons } from "../../data/playoffs.js";
import { find, findAll } from "../../lib/dom.js";
import { formatMoney, formatPercent, toneClass } from "../../lib/format.js";
import { html, render } from "../../lib/html.js";
import { clamp, layoutMap } from "./growth-map-layout.js";

// The Growth Map: every ranked team as a circle, growth from left to right, sized by
// revenue, one lane per division. Circles are packed so none overlap, and Replay walks
// through the last three quarters.
const FIRST_PAUSE = 1500;
const PAUSE = 1700;
const LATEST = 2; // the last of three quarters

// ---- Drawing ----

const laneMarkup = ({ division, top, height }, width) =>
  html`<g style="${divisionColor(division)}">
    <rect x="0" y="${top}" width="${width}" height="${height}" rx="6" class="lane" />
    <text x="14" y="${top + 23}" class="lane-name">${division}</text>
  </g>`;

const teamDot = (team, radius) =>
  html`<a href="#${team.slug}" tabindex="-1" data-dot="${team.slug}">
    <circle r="${radius}" fill="${team.palette.fill}" stroke="${team.palette.bright}" stroke-width="1.5" />
    <text y="4.5" fill="${team.palette.ink}" class="dot-code">${team.code}</text>
  </a>`;

const mapControls = (seasons, shown) =>
  html`<div class="map-controls">
    <button class="button" data-replay>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5l9 5.5-9 5.5z" fill="currentColor" /></svg
      >Replay
    </button>
    <div class="segmented" role="group" aria-label="Quarter">
      ${seasons.map(
        (season, index) =>
          html`<button data-quarter="${index}" aria-pressed="${index === shown}">
            ${season.replace(" 20", " ’")}
          </button>`,
      )}
    </div>
  </div>`;

const mapDrawing = ({ width, height, lanes, ticks, x, smallest }) => {
  const tickMark = (tick) =>
    html`<line
        x1="${x(tick)}"
        x2="${x(tick)}"
        y1="28"
        y2="${height - 8}"
        class="${tick ? "" : "zero-line"}"
      /><text x="${x(tick)}" y="18">${tick ? formatPercent(tick, 0) : "Flat"}</text>`;
  return html`<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
    ${lanes.map((lane) => laneMarkup(lane, width))}
    <g class="map-scale">${ticks.map(tickMark)}</g>
    ${lanes.flatMap((lane) => lane.teams).map((team) => teamDot(team, smallest))}
  </svg>`;
};

const mapMarkup = (map, seasons, shown) =>
  html`${mapControls(seasons, shown)}
    <div class="map-frame">
      ${mapDrawing(map)}
      <div class="map-tip" hidden></div>
    </div>
    <p class="visually-hidden">The table below lists the same teams with exact figures.</p>`;

const moveDot = (dot, { team, x, y, radius, isHidden }) => {
  const fitsCode = radius > 17 && team.code.length * 9 < radius * 1.9;
  dot.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  dot.style.opacity = isHidden ? 0 : 1;
  dot.style.pointerEvents = isHidden ? "none" : "";
  find("circle", dot).style.r = `${radius.toFixed(1)}px`;
  find("text", dot).style.opacity = fitsCode ? 1 : 0;
};

// ---- Moving through the quarters ----

class GrowthMap {
  #box;
  #seasons = recentSeasons();
  #map = null;
  #shown = LATEST;
  #timer = 0;

  constructor(box) {
    this.#box = box;
    box.addEventListener("pointerover", (event) => this.#showTip(event));
    box.addEventListener("pointerleave", () => (find(".map-tip", box).hidden = true));
    box.addEventListener("click", (event) => this.#handleClick(event));
    this.draw();
  }

  /** Lays the map out for the box's width. Does nothing if that hasn't changed. */
  draw = () => {
    const box = this.#box;
    const width = Math.max(280, box.clientWidth);
    if (width === this.#map?.width) return;
    this.#map = layoutMap(width, this.#seasons);
    box.classList.remove("animated");
    render(box, mapMarkup(this.#map, this.#seasons, this.#shown));
    this.#showQuarter(this.#shown);
    void box.offsetWidth; // place the circles before motion is switched on
    box.classList.add("animated");
  };

  #showQuarter(index) {
    this.#shown = index;
    for (const circle of this.#map.frames[index].values()) {
      moveDot(find(`[data-dot="${circle.team.slug}"]`, this.#box), circle);
    }
    findAll("[data-quarter]", this.#box).forEach((button, position) =>
      button.setAttribute("aria-pressed", position === index),
    );
  }

  #stop() {
    clearTimeout(this.#timer);
    this.#timer = 0;
  }

  #replay() {
    const next = () => {
      if (!this.#box.isConnected) return;
      this.#showQuarter(this.#shown + 1);
      this.#timer = this.#shown < LATEST ? setTimeout(next, PAUSE) : 0;
    };
    this.#stop();
    this.#showQuarter(0);
    this.#timer = setTimeout(next, FIRST_PAUSE);
  }

  #handleClick({ target }) {
    if (target.closest("[data-replay]")) this.#replay();
    const quarter = target.closest("[data-quarter]");
    if (!quarter) return;
    this.#stop();
    this.#showQuarter(Number(quarter.dataset.quarter));
  }

  #showTip({ target }) {
    const dot = target.closest?.("[data-dot]");
    const tip = find(".map-tip", this.#box);
    tip.hidden = !dot || this.#timer > 0; // nothing pops up while the replay runs
    if (tip.hidden) return;
    const { team, growth, revenue, x, y, radius } = this.#map.frames[this.#shown].get(dot.dataset.dot);
    render(
      tip,
      html`<b>${team.name}</b><span class="${toneClass(growth)}">${formatPercent(growth)}</span
        ><small>${formatMoney(revenue)} in ${this.#seasons[this.#shown]}</small>`,
    );
    tip.style.left = `${clamp(x, 104, this.#box.clientWidth - 104)}px`;
    tip.style.top = `${y - radius - 8}px`;
  }
}

/** Draws the map into a box and returns a function that draws it again at the box's new size. */
export const drawGrowthMap = (box) => new GrowthMap(box).draw;
