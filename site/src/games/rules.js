// The numbers and lists the games run on. Change the game here.

/** [name, career winnings needed] */
export const LEVELS = [
  ["Intern", 0],
  ["Analyst", 500],
  ["Associate", 1500],
  ["Vice President", 4000],
  ["Director", 10000],
  ["Managing Director", 25000],
  ["Partner", 60000],
];

/** The four position sizes on offer at each level. The last one is the limit. */
export const STAKE_SIZES = [
  [25, 50, 100, 250],
  [25, 100, 250, 500],
  [50, 250, 500, 1000],
  [100, 500, 1000, 2500],
  [250, 1000, 2500, 5000],
  [500, 2500, 5000, 10000],
  [1000, 5000, 10000, 25000],
];

export const STARTING_COINS = 1000;
export const SIGNING_BONUS = 500;
export const DAILY_PAY = 100;
export const STREAK_BONUS = 20; // added per day in a row, for up to five days

/** Fantasy Five: [key, name, conferences that qualify] */
export const FIVE_SPOTS = [
  ["bank", "Bank", ["bigbanks", "banks"]],
  ["pay", "Payments", ["payments", "fintech"]],
  ["fund", "Investor", ["assets", "wealth", "private"]],
  ["mkt", "Market", ["exchanges", "data"]],
  ["ins", "Insurer", ["insurance"]],
];

/** What first, second and third place pay, as a multiple of the buy-in. */
export const PLACE_PAYOUTS = [4, 2.5, 1.5];

/** Season points for finishing first to eighth. */
export const PLACE_POINTS = [10, 7, 5, 4, 3, 2, 1, 0];

export const THESIS_TAGS = ["Growth", "Margins", "Rates", "Credit", "Fees", "Deal", "Guidance", "Valuation"];

export const CREST_COLORS = [
  "#2fe48b",
  "#3b82f6",
  "#e5484d",
  "#f59f0a",
  "#8b5cf6",
  "#0fa3a3",
  "#e34ba9",
  "#e6e8ec",
];

export const CREST_PATTERNS = ["Halves", "Band", "Sash", "Stripes"];

/** [name, path, true when it is drawn as a line] */
export const EMBLEMS = [
  ["Initials", ""],
  ["Candles", "M-17 -17V17M-22 -9H-12V9H-22ZM0 -23V13M-5 -16H5V4H-5ZM17 -27V7M12 -20H22V-3H12Z"],
  ["Breakout", "M-24 15L-8 -1L3 8L24 -15M9 -16H24V-1", true],
  ["Crown", "M-22 16L-25 -13L-11 1L0 -19L11 1L25 -13L22 16Z"],
  ["Bolt", "M7 -26L-17 4H-3L-7 26L17 -6H3Z"],
  ["Diamond", "M-15 -17H15L26 -4L0 23L-26 -4Z"],
  ["Star", "M0 -25L7 -8L25 -7L11 4L16 22L0 12L-16 22L-11 4L-25 -7L-7 -8Z"],
  [
    "Globe",
    "M0 -23A23 23 0 100 23A23 23 0 000 -23M-23 0H23M0 -23C-16 -10 -16 10 0 23C16 10 16 -10 0 -23",
    true,
  ],
];
