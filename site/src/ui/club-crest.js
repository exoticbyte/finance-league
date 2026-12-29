import { HOUSE_CLUBS } from "../games/five.js";
import { clubName } from "../games/profile.js";
import { CREST_PATTERNS, EMBLEMS } from "../games/rules.js";
import { session } from "../games/state.js";
import { luminance, mixColors } from "../lib/color.js";
import { html } from "../lib/html.js";
import { SHIELD_PATH } from "./crest.js";

// Club crests: a color, a pattern and an emblem or initials on the league shield.
const initialsOf = (name) =>
  name
    ? name
        .split(/\s+/)
        .map((word) => word[0])
        .join("")
        .slice(0, 3)
        .toUpperCase()
    : "FL";

export const clubInitials = () => initialsOf(session.profile.name);

// In the order of CREST_PATTERNS.
const PATTERN_PATHS = [
  "M0 0H50V116H0Z",
  "M0 44H100V72H0Z",
  "M-10 20L20 -10L110 80L80 110Z",
  "M0 0H20V116H0ZM40 0H60V116H40ZM80 0H100V116H80Z",
];

const emblemMark = ([, path, isLine], ink) =>
  html`<path
    d="${path}"
    transform="translate(50 58)"
    fill="${isLine ? "none" : ink}"
    stroke="${ink}"
    stroke-width="${isLine ? 5 : 2.5}"
    stroke-linejoin="round"
    stroke-linecap="round"
  />`;

const initialsMark = (initials, ink) => {
  const isLong = initials.length > 2;
  return html`<text
    x="50"
    y="${isLong ? 67 : 71}"
    text-anchor="middle"
    font-size="${isLong ? 32 : 40}"
    fill="${ink}"
    class="crest-initials"
    >${initials}</text
  >`;
};

export const clubShield = (name, color, pattern, emblem = 0) => {
  const ink = luminance(color) > 0.3 ? "#0b0c0e" : "#ffffff";
  const clipId = `cc${pattern}${color.slice(1)}`;
  return html`<svg class="club-crest" viewBox="0 0 100 116" aria-hidden="true">
    <clipPath id="${clipId}"><path d="${SHIELD_PATH}" /></clipPath>
    <path d="${SHIELD_PATH}" fill="${color}" />
    <g clip-path="url(#${clipId})" fill="${mixColors(color, "#000000", 0.24)}">
      <path d="${PATTERN_PATHS[pattern % CREST_PATTERNS.length]}" />
    </g>
    <path
      d="${SHIELD_PATH}"
      transform="translate(50 58) scale(.88) translate(-50 -58)"
      fill="none"
      stroke="${ink}"
      stroke-opacity=".5"
      stroke-width="2.5"
    />
    ${EMBLEMS[emblem]?.[1] ? emblemMark(EMBLEMS[emblem], ink) : initialsMark(initialsOf(name), ink)}
  </svg>`;
};

export const clubCrest = () => {
  const { name, c, s, e } = session.profile;
  return clubShield(name, c, s, e);
};

/** Who a row in a Fantasy Five table belongs to. */
export const clubIdentity = (id) => {
  if (id === "me") return { name: clubName(), crest: clubCrest(), note: "You" };
  if (id === "spy") {
    return { name: "The S&P 500", crest: clubShield("S & P", "#4b5563", 3), note: "Benchmark" };
  }
  const club = HOUSE_CLUBS.find((other) => other.id === id);
  if (!club) return { name: id, crest: "", note: "" };
  return { name: club.name, crest: clubShield(club.name, club.color, club.pattern), note: club.note };
};
