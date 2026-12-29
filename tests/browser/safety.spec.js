// The page shows headlines, names and links that come from outside. These act out what
// happens when that data is hostile, broken or missing.
import { data, expect, test, visit } from "./support.js";

const ATTACK = `"><img src=x onerror="window.hacked=1"><script>window.hacked=1</script>`;
const BAD_LINK = "javascript:window.hacked=1";
const TODAY = "2026-12-23";

const hostileData = {
  headlines: data.teams.slice(0, 40).map(({ slug }, index) => ({
    id: ATTACK,
    slug,
    date: TODAY,
    added: TODAY,
    kind: index % 2 ? "news" : "move",
    title: ATTACK,
    summary: ATTACK,
    source: ATTACK,
    url: index % 3 ? BAD_LINK : `https://example.com/${ATTACK}`,
  })),
  leaders: data.teams.map(({ slug }) => ({
    slug,
    checked: TODAY,
    people: [
      {
        name: ATTACK,
        role: `Chief executive ${ATTACK}`,
        since: "2020",
        url: `https://example.com/${ATTACK}`,
      },
    ],
  })),
  history: data.teams.map(({ slug }) => ({
    slug,
    checked: TODAY,
    by: ATTACK,
    s: ATTACK,
    src: [{ n: ATTACK, u: `https://example.com/${ATTACK}` }],
    m: [{ k: ATTACK, t: ATTACK }],
  })),
  next: data.teams.map(({ slug }) => ({
    slug,
    checked: TODAY,
    items: [
      {
        when: ATTACK,
        text: ATTACK,
        source: ATTACK,
        url: `https://example.com/${ATTACK}`,
        until: "2027-06-01",
      },
    ],
  })),
};

const serve = (page, body, status = 200) =>
  page.route("**/live.json", (route) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const reload = async (page) => {
  const loaded = page.waitForResponse(/live\.json/);
  await page.reload();
  await loaded;
  await page.waitForTimeout(200);
};

test("markup in outside data stays text", async ({ site }) => {
  await serve(site, hostileData);
  await reload(site);
  for (const route of ["home", "wire", "moves", "following", "standings", "about"]) await visit(site, route);
  for (const { slug } of data.teams.slice(0, 12)) {
    await visit(site, slug);
    for (const tab of await site.locator("[role=tab]").all()) await tab.click();
  }
  await expect(site.locator("#main")).toContainText("onerror"); // shown as words
  expect(await site.evaluate(() => window.hacked)).toBeUndefined();
  expect(await site.locator('img, a[href^="javascript:"]').count()).toBe(0);
});

test("markup in a club's name and in the search box stays text", async ({ site }) => {
  await visit(site, "play");
  await site.locator("#main [data-join]").first().click();
  await site.locator("#club-name").fill('<img src=x onerror="hacked=1">');
  await site.locator("[data-create-club]").click();
  await site.keyboard.press("Escape");
  await visit(site, "play-profile");
  await site.keyboard.press("Control+K");
  await site.locator("#search-input").fill(ATTACK);
  expect(await site.locator("#main img, #search img").count()).toBe(0);
  expect(await site.evaluate(() => window.hacked)).toBeUndefined();
});

test("the browser itself refuses scripts that aren't the site's", async ({ page }) => {
  await page.goto("/");
  const ran = await page.evaluate(async () => {
    const script = document.createElement("script");
    script.textContent = "window.hacked = 1";
    document.body.append(script);
    await new Promise((resolve) => setTimeout(resolve, 50));
    return window.hacked;
  });
  expect(ran).toBeUndefined();
});

for (const [name, body, status] of [
  ["is missing", "Not found", 404],
  ["is cut off halfway", '{"headlines":[{"slug":"vi', 200],
  [
    "holds the wrong kinds of things",
    { headlines: 7, leaders: [null, 3, "x"], results: { a: 1 }, next: [[]] },
    200,
  ],
]) {
  test(`the site still works when live.json ${name}`, async ({ site }) => {
    await serve(site, body, status);
    await reload(site);
    await expect(site.locator(".race li")).not.toHaveCount(0);
    await visit(site, "wire");
    await expect(site.locator("h1")).toHaveText("The Wire");
  });
}

test.describe("with damaged saved data", () => {
  test.use({
    saved: {
      store: {
        "fl-club": { v: 1, m: true, coins: "x", calls: [{ t: "visa" }, 5], fives: [{}], st: 3, log: [null] },
        "dc-follow": ["nobody", 7, null],
        "fl-quotes": { px: { V: null } },
        "fl-news": "oops",
        "fl-results": [{ slug: "visa" }],
      },
    },
  });

  test("every page still opens", async ({ site }) => {
    for (const route of [
      "home",
      "following",
      "visa",
      "play",
      "play-calls",
      "play-five",
      "play-profile",
      "standings",
    ]) {
      await visit(site, route);
      await expect(site.locator("h1")).toHaveCount(1);
    }
  });
});
