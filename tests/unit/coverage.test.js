import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanViews, conferencesCovered, coverageCurve, mergeViews } from "../../site/src/games/coverage.js";
import { teams } from "../../site/src/data/league.js";

test("saved views that aren't a team and a day are dropped", () => {
  assert.deepEqual(cleanViews({ visa: "2026-12-01", nobody: "2026-12-01", chime: "soon" }), {
    visa: "2026-12-01",
  });
  assert.deepEqual(cleanViews(null), {});
  assert.deepEqual(cleanViews("visa"), {});
});

test("two devices' views are combined, keeping the earlier day", () => {
  assert.deepEqual(
    mergeViews({ visa: "2026-12-05", chime: "2026-12-06" }, { visa: "2026-12-01", bill: "2026-12-07" }),
    { visa: "2026-12-01", chime: "2026-12-06", bill: "2026-12-07" },
  );
});

test("coverage only climbs, and a conference counts once all of it has been opened", () => {
  const banks = teams.filter((team) => team.conference === "banks");
  const views = Object.fromEntries(banks.map(({ slug }, index) => [slug, `2026-12-0${1 + (index % 3)}`]));
  assert.deepEqual(coverageCurve(views), [0, 3, 6, 8]);
  assert.equal(conferencesCovered(views), 1);
  delete views[banks[0].slug];
  assert.equal(conferencesCovered(views), 0);
});
