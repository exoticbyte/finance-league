import { conferencesIn, divisions } from "../../data/league.js";
import { growthInQuarter, rankedTeams } from "../../data/ranking.js";

// Where every circle on the Growth Map goes. Nothing here touches the page.
const GAP = 2; // between circles
const LANE_GAP = 8;
const LANES_START = 34; // room for the scale along the top

// Growth beyond these is drawn at the edge, so one runaway team can't squash the rest.
const LOWEST = -60;
const HIGHEST = 80;

const WIDE = { largest: 46, smallest: 11, padding: 24, title: 48, laneSpace: 66, tickEvery: 20 };
const NARROW = { largest: 22, smallest: 5, padding: 14, title: 42, laneSpace: 58, tickEvery: 40 };

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// ---- Packing ----

/**
 * Finds the closest free spot to the middle of the lane. The only places worth trying
 * are the middle itself and just touching a circle that's in the way.
 */
const findSpot = (circle, placed) => {
  const near = placed.filter((other) => Math.abs(other.x - circle.x) < other.radius + circle.radius + GAP);
  const spots = [0];
  for (const other of near) {
    const reach = other.radius + circle.radius + GAP;
    const offset = Math.sqrt(reach ** 2 - (other.x - circle.x) ** 2);
    spots.push(other.offset + offset, other.offset - offset);
  }
  const isFree = (spot) =>
    near.every(
      (other) =>
        (other.x - circle.x) ** 2 + (other.offset - spot) ** 2 >=
        (other.radius + circle.radius + GAP) ** 2 - 0.01,
    );
  return spots.filter(isFree).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
};

/** Places the biggest circles first and fits the small ones around them. */
const packLane = (circles) => {
  const placed = [];
  for (const circle of [...circles].sort((a, b) => b.radius - a.radius)) {
    placed.push({ ...circle, offset: findSpot(circle, placed) });
  }
  return placed;
};

// ---- The scales ----

/** One list per quarter: every team with a figure for it, and what the figure is. */
const pointsFor = (season) =>
  rankedTeams
    .map((team) => ({ team, ...growthInQuarter(team, season) }))
    .filter((point) => point.growth !== undefined);

const growthScale = (points, width, { padding, tickEvery }) => {
  const growths = points.map((point) => point.growth);
  const low = Math.max(LOWEST, Math.min(...growths) - 3);
  const high = Math.min(HIGHEST, Math.max(...growths) + 3);
  const ticks = [];
  for (let tick = Math.ceil(low / tickEvery) * tickEvery; tick <= high; tick += tickEvery) ticks.push(tick);
  const x = (growth) => padding + ((width - 2 * padding) * (clamp(growth, low, high) - low)) / (high - low);
  return { x, ticks };
};

// ---- The lanes ----

const teamsIn = (division) => {
  const slugs = conferencesIn(division).map((conference) => conference.slug);
  return rankedTeams.filter((team) => slugs.includes(team.conference));
};

/** One division: its circles packed for each quarter, and a height that fits the tallest of them. */
const layoutLane = (division, top, seasonPoints, { toCircle, sizes }) => {
  const teams = teamsIn(division);
  const packed = seasonPoints.map((points) =>
    packLane(points.filter((point) => teams.includes(point.team)).map(toCircle)),
  );
  const circles = packed.flat();
  const above = Math.min(...circles.map((circle) => circle.offset - circle.radius));
  const below = Math.max(...circles.map((circle) => circle.offset + circle.radius));
  return {
    division,
    teams,
    packed,
    top,
    middle: top + sizes.title - above,
    height: below - above + sizes.laneSpace,
  };
};

/** Every team's circle in one quarter. A team with no figure waits, hidden, at zero growth. */
const frameFor = (index, lanes, waiting) => {
  const frame = new Map();
  for (const { teams, packed, middle } of lanes) {
    for (const team of teams) frame.set(team.slug, { team, isHidden: true, y: middle, ...waiting });
    for (const circle of packed[index]) {
      frame.set(circle.team.slug, { ...circle, y: middle + circle.offset });
    }
  }
  return frame;
};

export const layoutMap = (width, seasons) => {
  const sizes = width < 620 ? NARROW : WIDE;
  const seasonPoints = seasons.map(pointsFor);
  const points = seasonPoints.flat();
  const mostRevenue = Math.max(...points.map((point) => point.revenue));
  const { x, ticks } = growthScale(points, width, sizes);
  const toCircle = (point) => ({
    ...point,
    x: x(point.growth),
    radius: Math.max(sizes.smallest, sizes.largest * Math.sqrt(point.revenue / mostRevenue)),
  });

  const lanes = [];
  let top = LANES_START;
  for (const division of divisions) {
    const lane = layoutLane(division, top, seasonPoints, { toCircle, sizes });
    lanes.push(lane);
    top += lane.height + LANE_GAP;
  }
  const waiting = { x: x(0), radius: sizes.smallest };
  const frames = seasons.map((_, index) => frameFor(index, lanes, waiting));
  return { width, height: top, lanes, frames, ticks, x, smallest: sizes.smallest };
};
