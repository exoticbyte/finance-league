// Team colors. Every shade a team needs is worked out from its one brand color.
const toRgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const toHex = (rgb) => {
  const pair = (value) =>
    Math.round(Math.max(0, Math.min(255, value)))
      .toString(16)
      .padStart(2, "0");
  return `#${rgb.map(pair).join("")}`;
};

/** A color part of the way from one to another. An amount of 0 is the first, 1 the second. */
export const mixColors = (from, to, amount) => {
  const target = toRgb(to);
  return toHex(toRgb(from).map((value, index) => value + (target[index] - value) * amount));
};

/** How bright a color looks, from 0 to 1. This is the formula in the accessibility guidelines (WCAG). */
export const luminance = (hex) => {
  const [red, green, blue] = toRgb(hex).map((value) => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const BLACK = "#000000";
const WHITE = "#ffffff";
const contrastWithWhite = (hex) => 1.05 / (luminance(hex) + 0.05);

// Darkens a color until white text on it is easy to read.
const darkenForText = (hex) => {
  let color = hex;
  for (let step = 0; step < 14 && contrastWithWhite(color) < 5.2; step++) {
    color = mixColors(color, BLACK, 0.06);
  }
  return color;
};

// Lightens a color until it shows up on the dark page.
const brightenForPage = (hex) => {
  let color = hex;
  for (let step = 0; step < 8 && luminance(color) < 0.17; step++) color = mixColors(color, WHITE, 0.2);
  return color;
};

/** The shades a team is drawn in: its fill, text on it, a version for dark pages, and a trim. */
export const teamPalette = (brandColor) => {
  const isLight = luminance(brandColor) > 0.3;
  const fill = isLight ? brandColor : darkenForText(brandColor);
  return {
    isLight,
    fill,
    ink: isLight ? "#0b0c0e" : WHITE,
    bright: brightenForPage(fill),
    trim: isLight ? mixColors(fill, BLACK, 0.3) : mixColors(fill, WHITE, 0.38),
  };
};

/** The palette as CSS variables, for a style attribute. */
export const teamColors = ({ palette }) =>
  `--team:${palette.fill};--team-ink:${palette.ink};--team-bright:${palette.bright};--ring:${palette.bright}`;
