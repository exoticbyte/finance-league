// The page ranks teams again when a result arrives after SQL last ran. Both have to agree,
// or a team's place would jump for no reason. These run the page's version over the same data.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { headToHeadWins, sqlIsCurrent } from "../../site/src/data/head-to-head.js";
import { league, teamBySlug, teams } from "../../site/src/data/league.js";
import { bracketFor } from "../../site/src/data/playoffs.js";
import { rankedTeams, rankTeams } from "../../site/src/data/ranking.js";

const sql = JSON.parse(readFileSync(new URL("../../build/league.json", import.meta.url), "utf8"));
rankTeams();

const isClose = (a, b) => Math.abs(a - b) < 1e-5;

/** Makes the page work everything out itself, as it does once anything new has come in. */
const withoutSql = (check) => {
  const { result } = rankedTeams[0];
  rankedTeams[0].result = { ...result, quarterEnd: "2000-01-01" };
  assert.ok(!sqlIsCurrent());
  try {
    check();
  } finally {
    rankedTeams[0].result = result;
  }
};

test("ranks, margins and streaks match SQL", () => {
  assert.deepEqual(rankedTeams.map((team) => team.slug), sql.standings.map((row) => row.team_id)); // prettier-ignore
  for (const row of sql.standings) {
    const { rank, conferenceRank, stats } = teamBySlug(row.team_id);
    assert.equal(rank, row.league_rank);
    assert.equal(conferenceRank, row.conference_rank, row.team_id);
    assert.equal(stats.streak, row.streak, row.team_id);
    assert.ok(
      isClose(stats.margin, row.growth_margin),
      `${row.team_id}: ${stats.margin} ${row.growth_margin}`,
    );
  }
});

test("brackets match SQL", () => {
  assert.ok(sqlIsCurrent());
  const summary = (season) =>
    bracketFor(season)?.rounds.map((games) =>
      games.map((game) => [
        game.a.team.slug,
        game.b.team.slug,
        game.pointsA,
        game.pointsB,
        game.winner.team.slug,
      ]),
    );
  for (const season of Object.keys(league.brackets)) {
    const fromSql = summary(season);
    withoutSql(() => assert.deepEqual(summary(season), fromSql, season));
  }
});

test("head to head matches SQL for every pair", () => {
  const all = () => rankedTeams.map((a) => rankedTeams.map((b) => headToHeadWins(a, b)));
  const fromSql = all();
  withoutSql(() => assert.deepEqual(all(), fromSql));
});

test("private firms are never ranked", () => {
  for (const team of teams.filter((other) => !other.stats)) assert.equal(team.rank ?? null, null);
});
