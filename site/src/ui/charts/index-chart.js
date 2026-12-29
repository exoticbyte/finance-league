import { ui } from "../../app/state.js";
import { teamBySlug } from "../../data/league.js";
import { firstSharedQuarter } from "../../data/ranking.js";
import { formatQuarter } from "../../lib/format.js";
import { html, render } from "../../lib/html.js";
import { linePath } from "../crest.js";

// Two teams' revenue on one chart, both starting at 100, so the lines show who grew faster.
const LABEL_SPACE = 46;

const indexed = (team, from) => {
  const quarters = team.quarters.filter((quarter) => quarter.end >= from);
  const base = quarters[0].revenue;
  return quarters.map(({ end, revenue }) => ({ end, value: (100 * revenue) / base }));
};

// Keeps the two names from printing over each other when the lines end close together.
const spreadLabels = ([first, second]) => {
  if (Math.abs(first - second) >= LABEL_SPACE) return [first, second];
  const middle = (first + second) / 2;
  const shift = first < second ? -LABEL_SPACE / 2 : LABEL_SPACE / 2;
  return [middle + shift, middle - shift];
};

const teamLine = (team, line, { x, y, labelY, isNarrow }) => {
  const color = team.palette.bright;
  const last = line.at(-1).value;
  const end = x(line.length - 1);
  return html`<g>
    <path
      d="${linePath(line.map(({ value }, index) => [x(index), y(value)]))}"
      fill="none"
      stroke="${color}"
      stroke-width="4"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
    <circle cx="${end}" cy="${y(last)}" r="7" fill="${color}" stroke="var(--bg)" stroke-width="3" />
    <text class="end" x="${end + 16}" y="${labelY + 2}">${last.toFixed(0)}</text>
    <text class="team-name" x="${end + 16}" y="${labelY + 20}"
      >${isNarrow && team.name.length > 11 ? team.code : team.name}</text
    >
  </g>`;
};

const scalesFor = (lines, width) => {
  const isNarrow = width < 520;
  const height = isNarrow ? 210 : 240;
  const right = width - (isNarrow ? 96 : 160);
  const values = lines.flat().map(({ value }) => value);
  const [high, low] = [Math.max(...values) * 1.06, Math.min(...values, 100) * 0.94];
  const last = Math.max(...lines.map((line) => line.length)) - 1;
  return {
    width,
    height,
    right,
    last,
    isNarrow,
    labelEvery: isNarrow ? 3 : width < 720 ? 2 : 1,
    x: (index) => 8 + ((right - 8) * index) / last,
    y: (value) => 14 + ((height - 46) * (high - value)) / (high - low),
  };
};

const quarterLabels = (line, { x, height, last, labelEvery }) =>
  line.map(({ end }, index) =>
    (last - index) % labelEvery
      ? ""
      : html`<text
          class="quarter-label"
          x="${x(index)}"
          y="${height - 8}"
          text-anchor="${index ? "middle" : "start"}"
          >${formatQuarter(end, true)}</text
        >`,
  );

const chartMarkup = (matchup, lines, scales) => {
  const { width, height, right, y } = scales;
  const labels = spreadLabels(lines.map((line) => y(line.at(-1).value)));
  const spoken = matchup.map(({ name }, index) => `${name} ends at ${lines[index].at(-1).value.toFixed(0)}`);
  return html`<svg
    class="index-chart"
    width="${width}"
    height="${height}"
    viewBox="0 0 ${width} ${height}"
    role="img"
    aria-label="${spoken.join(", ")}"
  >
    <line
      x1="8"
      x2="${right}"
      y1="${y(100)}"
      y2="${y(100)}"
      stroke="var(--line-strong)"
      stroke-dasharray="3 4"
    />
    ${quarterLabels(lines[0], scales)}
    ${matchup.map((team, index) => teamLine(team, lines[index], { ...scales, labelY: labels[index] }))}
  </svg>`;
};

/** Draws the chart into a box and returns a function that draws it again at the box's new size. */
export const drawIndexChart = (box) => {
  const matchup = ui.matchup.map(teamBySlug);
  const from = firstSharedQuarter(...matchup);
  const lines = matchup.map((team) => indexed(team, from));
  const draw = () => {
    render(box, chartMarkup(matchup, lines, scalesFor(lines, Math.max(280, box.clientWidth))));
  };
  draw();
  return draw;
};
