import { divisionColor, teams } from "../../data/league.js";
import { coverageByConference, coverageCurve, viewCount } from "../../games/coverage.js";
import { session } from "../../games/state.js";
import { plural } from "../../lib/format.js";
import { html } from "../../lib/html.js";
import { conferenceIcon } from "../../ui/icons.js";

// The companies covered so far, over time and by conference.
const WIDTH = 560;
const HEIGHT = 150;
const MARGIN = 8;

const curve = () => {
  const totals = coverageCurve(session.profile.seen);
  if (totals.length < 3) return "";
  const last = totals.at(-1);
  const points = totals
    .map((total, index) => {
      const x = (WIDTH * index) / (totals.length - 1);
      const y = HEIGHT - MARGIN - ((HEIGHT - 2 * MARGIN) * total) / last;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("L");
  return html`<svg
    class="profit-chart up"
    viewBox="0 0 ${WIDTH} ${HEIGHT}"
    role="img"
    aria-label="${plural(last, "company", "companies")} viewed over ${plural(totals.length - 1, "day")}"
    preserveAspectRatio="none"
  >
    <path class="area" d="M${points}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z" />
    <path class="left" d="M${points}" />
  </svg>`;
};

const row = ({ conference, viewed, count }) =>
  html`<li style="${divisionColor(conference.division)}" class="${viewed === count ? "covered" : ""}">
    ${conferenceIcon(conference)}<b><a href="#${conference.slug}">${conference.name}</a></b
    ><i><u style="width:${((100 * viewed) / count).toFixed(0)}%"></u></i><span>${viewed} of ${count}</span>
  </li>`;

export const coverageSection = () => {
  const { seen } = session.profile;
  return html`<section class="coverage-section">
    <div class="section-header">
      <h2 class="display">Companies Viewed</h2>
      <span>${viewCount(seen)} of ${teams.length}</span>
    </div>
    ${curve()}
    <ul class="conference-records coverage">
      ${coverageByConference(seen).map(row)}
    </ul>
  </section>`;
};
