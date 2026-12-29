import { find } from "../../lib/dom.js";
import { formatMoney, formatPercent, formatQuarter, toneClass } from "../../lib/format.js";
import { html, render } from "../../lib/html.js";
import { linePath } from "../crest.js";

// Revenue, or profit where we have it, by quarter. Point at the chart or use the
// arrow keys to read one quarter at a time.
const FIELDS = { revenue: "Revenue", profit: "Profit" };
const RANGES = { "1y": ["1Y", 5], "2y": ["2Y", 9], all: ["All", Infinity] }; // name, quarters shown
const GRID_LINES = 4;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

const latest = (team, field, range) => {
  const [, count] = RANGES[range];
  return team.quarters.filter((quarter) => quarter[field] !== undefined).slice(-count);
};

const changeOver = (quarters, field) => {
  const [first, last] = [quarters.at(0)?.[field], quarters.at(-1)?.[field]];
  return quarters.length > 1 && first > 0 ? (100 * (last - first)) / first : null;
};

/** Turns quarters into positions on a chart of a given width. */
const layoutFor = (values, width) => {
  const isNarrow = width < 560;
  const height = isNarrow ? 230 : 310;
  const plot = { left: 6, right: width - (isNarrow ? 60 : 78), top: 22, bottom: height - 32 };
  const [low, high] = [Math.min(...values, 0), Math.max(...values, 0)];
  const padding = (high - low || 1) * 0.1;
  const [floor, ceiling] = [low < 0 ? low - padding : 0, high + padding];
  const step = (plot.right - plot.left) / Math.max(1, values.length - 1);
  const x = (index) => (values.length > 1 ? plot.left + index * step : (plot.left + plot.right) / 2);
  const y = (value) => plot.top + ((plot.bottom - plot.top) * (ceiling - value)) / (ceiling - floor);
  return { width, height, plot, floor, ceiling, x, y, points: values.map((value, i) => [x(i), y(value)]) };
};

// ---- Drawing ----

const controls = (team, view) => {
  const hasProfit = team.quarters.some((quarter) => quarter.profit !== undefined);
  return html`<div class="chart-controls">
    ${
      hasProfit
        ? html`<div class="segmented" role="group" aria-label="Show">
            ${Object.entries(FIELDS).map(
              ([field, name]) =>
                html`<button data-field="${field}" aria-pressed="${view.field === field}">${name}</button>`,
            )}
          </div>`
        : ""
    }
    <div class="segmented" role="group" aria-label="Range">
      ${Object.entries(RANGES).map(([range, [name]]) => {
        const change = changeOver(latest(team, view.field, range), view.field);
        return html`<button data-range="${range}" aria-pressed="${view.range === range}">
          ${name}<small class="${toneClass(change)}">${formatPercent(change, 0)}</small>
        </button>`;
      })}
    </div>
  </div>`;
};

const grid = ({ plot, floor, ceiling, width, y }) => {
  const values = Array.from(
    { length: GRID_LINES },
    (_, index) => ceiling - ((ceiling - floor) * index) / (GRID_LINES - 1),
  );
  const line = (value, className = "") =>
    html`<line
      class="${className}"
      x1="${plot.left}"
      x2="${plot.right + 8}"
      y1="${y(value).toFixed(1)}"
      y2="${y(value).toFixed(1)}"
    />`;
  return html`<g class="grid">
      ${values.map(
        (value) =>
          html`${line(value)}<text x="${width - 4}" y="${(y(value) + 4).toFixed(1)}" text-anchor="end"
              >${Math.abs(value) < 1e-9 ? "$0" : formatMoney(value, 1)}</text
            >`,
      )}
    </g>
    ${floor < 0 ? line(0, "zero") : ""}`;
};

// Labels are thinned out so they never touch, counting back from the latest quarter.
const quarterLabels = (quarters, { plot, height, x }) => {
  const room = Math.max(2, Math.floor(plot.right / 70));
  const every = Math.max(1, Math.ceil(quarters.length / room));
  return html`<g class="chart-labels">
    ${quarters.map((quarter, index) => {
      if ((quarters.length - 1 - index) % every) return "";
      return html`<text
        x="${clamp(x(index), 18, plot.right - 10).toFixed(1)}"
        y="${height - 8}"
        text-anchor="middle"
        >${formatQuarter(quarter.end, true)}</text
      >`;
    })}
  </g>`;
};

const chart = (team, quarters, field, layout) => {
  const { width, height, plot, points, y } = layout;
  const line = linePath(points);
  const area = `${line}L${points.at(-1)[0].toFixed(1)} ${y(0).toFixed(1)}L${points[0][0].toFixed(1)} ${y(0).toFixed(1)}Z`;
  const spoken = quarters.map((quarter) => `${formatQuarter(quarter.end)} ${formatMoney(quarter[field])}`);
  const gradient = `fill-${team.slug}-${field}`;
  return html`<svg
    width="${width}"
    height="${height}"
    viewBox="0 0 ${width} ${height}"
    role="img"
    tabindex="0"
    aria-label="${FIELDS[field]} by quarter: ${spoken.join(", ")}"
  >
    <defs>
      <linearGradient id="${gradient}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color:var(--team-bright);stop-opacity:.42" />
        <stop offset="1" style="stop-color:var(--team-bright);stop-opacity:0" />
      </linearGradient>
    </defs>
    ${grid(layout)}
    <path d="${area}" fill="url(#${gradient})" />
    <path
      d="${line}"
      fill="none"
      style="stroke:var(--team-bright)"
      stroke-width="3"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
    ${quarterLabels(quarters, layout)}
    <line
      id="chart-crosshair"
      y1="${plot.top - 6}"
      y2="${plot.bottom}"
      stroke="var(--line-strong)"
      stroke-dasharray="3 3"
      opacity="0"
    />
    <circle id="chart-dot" r="6" style="fill:var(--team-bright);stroke:var(--bg)" stroke-width="3" />
    <rect x="0" y="0" width="${plot.right + 10}" height="${height}" fill="transparent" />
  </svg>`;
};

const readout = (quarter, previous, field) => {
  const value = quarter[field];
  const name = field === "profit" && value < 0 ? "Loss" : FIELDS[field];
  const before = previous?.[field];
  const change = before ? (100 * (value - before)) / Math.abs(before) : null;
  return html`<span class="display">${formatMoney(value)}</span
    ><small
      >${name} ·
      ${formatQuarter(quarter.end)}${previous ? html` · <span class="${toneClass(change)}">${formatPercent(change)} Vs Last Quarter</span>` : ""}</small
    >`;
};

// ---- Pointing at a quarter ----

const addPointer = (box, quarters, field, { width, points }) => {
  const svg = find("svg", box);
  const [dot, crosshair, tip] = ["#chart-dot", "#chart-crosshair", "#chart-tip"].map((id) => find(id, box));
  const last = quarters.length - 1;
  let current = last;

  const show = (index, isPointing) => {
    current = index;
    const [x, y] = points[index];
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    crosshair.setAttribute("x1", x);
    crosshair.setAttribute("x2", x);
    crosshair.setAttribute("opacity", isPointing ? 1 : 0);
    tip.style.opacity = isPointing ? 1 : 0;
    tip.style.left = `${clamp(x, 70, width - 70)}px`;
    tip.style.top = `${y}px`;
    const quarter = quarters[index];
    render(tip, html`${formatQuarter(quarter.end)}<b>${formatMoney(quarter[field])}</b>`);
    render(find("#chart-readout", box), readout(quarter, quarters[index - 1], field));
  };
  const pointAt = (event) => {
    const area = svg.getBoundingClientRect();
    const pointer = ((event.clientX - area.left) * width) / area.width;
    const distances = points.map(([x]) => Math.abs(x - pointer));
    show(distances.indexOf(Math.min(...distances)), true);
  };
  const rest = () => show(last, false);

  svg.addEventListener("pointermove", pointAt);
  svg.addEventListener("pointerdown", pointAt);
  svg.addEventListener("pointerleave", rest);
  svg.addEventListener("blur", rest);
  svg.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    show(clamp(current + step, 0, last), true);
  });
  rest();
};

/** Draws the chart into a box and returns a function that draws it again at the box's new size. */
export const drawRevenueChart = (box, team) => {
  const view = { field: "revenue", range: "all" };
  const draw = () => {
    const quarters = latest(team, view.field, view.range);
    const values = quarters.map((quarter) => quarter[view.field]);
    const layout = layoutFor(values, Math.max(280, box.clientWidth));
    render(
      box,
      html`<div class="chart-top">
          <div class="chart-readout" id="chart-readout" aria-live="polite"></div>
          ${controls(team, view)}
        </div>
        <div class="chart-canvas">
          ${chart(team, quarters, view.field, layout)}
          <div class="chart-tip" id="chart-tip"></div>
        </div>`,
    );
    addPointer(box, quarters, view.field, layout);
  };
  box.addEventListener("click", (event) => {
    const { dataset } = event.target.closest("[data-field], [data-range]") || {};
    if (!dataset) return;
    Object.assign(view, dataset);
    draw();
    find(dataset.field ? `[data-field="${view.field}"]` : `[data-range="${view.range}"]`, box).focus();
  });
  draw();
  return draw;
};
