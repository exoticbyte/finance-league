import { data, expect, test, visit } from "./support.js";

const PAGES = [
  "home", "standings", "playoffs", "compare", "compare-visa--mastercard", "wire", "moves", "following",
  "about", "terms", "privacy", "play", "play-gameday", "play-five", "play-calls", "play-rankings", "play-profile",
  ...data.conferences.map(({ slug }) => slug),
]; // prettier-ignore

/** Words that only show up when a value is missing or a template is broken. */
const brokenText = (page) =>
  page.evaluate(() => {
    const markup = document.body.cloneNode(true);
    markup.querySelectorAll("script").forEach((script) => script.remove());
    const found = markup.innerHTML.match(
      /.{0,60}(undefined|NaN|\[object |Infinity|&lt;\/?[a-z]|[a-z]: *<\/).{0,40}/,
    );
    return found?.[0] ?? null;
  });

for (const [name, saved] of [
  ["a first visit", {}],
  ["a member with share prices", { club: true, quotes: true }],
]) {
  test.describe(name, () => {
    test.use({ saved });

    test("every page and every choice on it", async ({ site }) => {
      for (const route of PAGES) {
        await visit(site, route);
        expect(await site.locator("h1").count(), `${route} has one main heading`).toBe(1);
        const choices = site.locator("#main .segmented button:visible:not([data-stake])");
        for (let index = 0; index < (await choices.count()); index++) {
          await choices.nth(index).click();
          expect(await brokenText(site), `${route}, choice ${index}`).toBeNull();
        }
        expect(await brokenText(site), route).toBeNull();
      }
    });
  });
}

test.describe("teams", () => {
  test.use({ saved: { quotes: true } });
  const QUARTERS = [0, 1, 2, 3];
  for (const part of QUARTERS) {
    test(`all five tabs of every team, part ${part + 1}`, async ({ site }) => {
      for (const { slug, name } of data.teams.filter((_, index) => index % QUARTERS.length === part)) {
        await visit(site, slug);
        await expect(site.locator("h1")).toHaveText(name);
        for (const tab of await site.locator("[role=tab]").all()) {
          await tab.click();
          await expect(tab).toHaveAttribute("aria-selected", "true");
          expect(await brokenText(site), `${slug}, ${await tab.textContent()}`).toBeNull();
        }
      }
    });
  }
});

test("an address that doesn't exist goes Home", async ({ site }) => {
  await visit(site, "no-such-page");
  await expect(site.locator("h1")).toHaveText("Finance League");
});
