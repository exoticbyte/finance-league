import { html } from "../lib/html.js";

// Team crests and banner art, drawn from the team's code and colors. No company logos.
const range = (count) => Array.from({ length: count }, (_, index) => index);

// ---- Crests ----

const line = (ink, width, opacity) =>
  html`fill="none" stroke="${ink}" stroke-width="${width}" stroke-opacity="${opacity}"`;

const squares = (ink) =>
  [17, 12.5, 8].map(
    (half) =>
      html`<rect
        x="${20 - half}"
        y="${20 - half}"
        width="${2 * half}"
        height="${2 * half}"
        rx="${half / 3}"
        ${line(ink, 1.6, 0.17)}
      />`,
  );

const chevrons = (ink) =>
  [6, 14, 22, 30, 38].map(
    (y) => html`<path d="M-2 ${y + 6}L20 ${y - 5}L42 ${y + 6}" ${line(ink, 2.4, 0.15)} />`,
  );

const stripes = (ink) =>
  [-24, -10, 4, 18, 32].map((x) => html`<path d="M${x} 44L${x + 28} -4" ${line(ink, 5, 0.13)} />`);

const rings = (ink) =>
  [19, 14, 9].map((radius) => html`<circle cx="20" cy="20" r="${radius}" ${line(ink, 1.6, 0.17)} />`);

const PATTERNS = [squares, chevrons, stripes, rings];

// Longer codes get smaller letters. Sizes for one to five characters.
const CODE_SIZES = [18, 15, 12.5, 10.5, 9];
const BANNER_SIZES = [36, 36, 29, 24, 20];
const sizeFor = (code, sizes) => sizes[Math.min(code.length, sizes.length) - 1];

export const crest = (team, className = "") => {
  const { fill, ink } = team.palette;
  const size = sizeFor(team.code, CODE_SIZES);
  return html`<svg class="crest ${className}" viewBox="0 0 40 40" aria-hidden="true">
    <rect width="40" height="40" fill="${fill}" />
    ${PATTERNS[team.seed % PATTERNS.length](ink)}
    <text x="20" y="${(20 + size * 0.37).toFixed(1)}" text-anchor="middle" font-size="${size}" fill="${ink}">
      ${team.code}
    </text>
  </svg>`;
};

// ---- Banner art ----

export const SHIELD_PATH = "M50 0L100 17V58C100 88 79 107 50 116C21 107 0 88 0 58V17Z";

/** One shield outline. x and y are its middle. */
const shieldFrame = ({ x, y, scale, color, opacity, width }) =>
  html`<path
    d="${SHIELD_PATH}"
    transform="translate(${x} ${y}) scale(${scale.toFixed(2)}) translate(-50 -58)"
    ${line(color, width, opacity.toFixed(2))}
    vector-effect="non-scaling-stroke"
  />`;

/** Shields spreading out from a solid emblem, in the team's own two tones. */
export const bannerArt = (team, isBold = true, x = 300) => {
  const { fill, ink, trim } = team.palette;
  const size = sizeFor(team.code, BANNER_SIZES);
  const frames = range(12).map((index) =>
    shieldFrame({
      x,
      y: 150,
      scale: 1.18 + index * 0.36,
      color: index % 2 ? ink : trim,
      opacity: 0.55 - index * 0.035,
      width: isBold ? 2.2 : 1.6,
    }),
  );
  return html`<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="300" fill="${fill}" />
    ${frames}
    <g class="crest-core">
      <path d="${SHIELD_PATH}" transform="translate(${x} 150) translate(-50 -58)" fill="${ink}" />
      <path
        d="${SHIELD_PATH}"
        transform="translate(${x} 150) scale(.84) translate(-50 -58)"
        fill="none"
        stroke="${fill}"
        stroke-width="2.5"
        vector-effect="non-scaling-stroke"
      />
      <text
        x="${x}"
        y="${(150 + size * 0.36).toFixed(1)}"
        text-anchor="middle"
        font-size="${size}"
        fill="${fill}"
      >
        ${team.code}
      </text>
    </g>
  </svg>`;
};

/** A quieter version for small cards. */
export const smallArt = ({ palette: { ink, trim } }) =>
  html`<svg class="banner-svg" viewBox="0 0 126 164" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${range(9).map((index) =>
      shieldFrame({
        x: 98,
        y: 60,
        scale: 0.5 + index * 0.3,
        color: index % 2 ? ink : trim,
        opacity: 0.32 - index * 0.03,
        width: 1.5,
      }),
    )}
  </svg>`;

// ---- Sparklines ----

/** Points as an SVG path, starting with a move and joined by lines. */
export const linePath = (points) =>
  points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** The last eight quarters of revenue as a tiny line. */
export const sparkline = (team, width = 50, height = 26) => {
  const values = team.quarters.slice(-8).map((quarter) => quarter.revenue);
  if (values.length < 2) return html`<span class="sparkline"></span>`;
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values.map((value, index) => [
    2 + ((width - 4) * index) / (values.length - 1),
    3 + (height - 6) * (1 - (value - low) / span),
  ]);
  const color = team.stats?.yearGrowth < 0 ? "var(--down)" : "var(--up)";
  return html`<svg class="sparkline" viewBox="0 0 ${width} ${height}" aria-hidden="true">
    <path d="${linePath(points)}" stroke="${color}" />
  </svg>`;
};
