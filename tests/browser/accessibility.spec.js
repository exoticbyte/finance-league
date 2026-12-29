import AxeBuilder from "@axe-core/playwright";
import { expect, test, visit } from "./support.js";

const ROUTES = [
  "home", "standings", "playoffs", "compare", "wire", "following", "about", "play", "play-gameday",
  "play-five", "play-calls", "play-rankings", "play-profile", "bigbanks", "jpmorgan", "citadel",
]; // prettier-ignore

const audit = async (page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .disableRules("skip-link") // every page is a #address, so a tab scrolled out of its row looks like a broken one
    .analyze();
  return violations.map(
    ({ id, nodes }) => `${id}: ${nodes.length}x ${nodes[0].target} ${nodes[0].any[0]?.message ?? ""}`,
  );
};

test.use({ saved: { club: true, quotes: true } });

for (const [name, width] of [
  ["desktop", 1280],
  ["phone", 390],
]) {
  test(`WCAG 2.2 AA on every kind of page, ${name}`, async ({ site }) => {
    test.slow();
    await site.setViewportSize({ width, height: 844 });
    for (const route of ROUTES) {
      await visit(site, route);
      expect.soft(await audit(site), route).toEqual([]);
      if (route !== "jpmorgan") continue;
      for (const tab of ["about", "office", "jobs", "news"]) {
        await site.locator(`#tab-${tab}`).click();
        expect.soft(await audit(site), `${route}, ${tab}`).toEqual([]);
      }
    }
  });
}

test("WCAG 2.2 AA in the windows", async ({ site }) => {
  const windows = {
    "#search-open": "#search",
    "#conference-button": "#conferences",
    "#main [data-edit-club]": "#club",
  };
  for (const [button, dialog] of Object.entries(windows)) {
    await visit(site, "play-profile");
    await site.locator(button).first().click();
    await expect(site.locator(dialog)).toBeVisible();
    expect.soft(await audit(site), dialog).toEqual([]);
    await site.keyboard.press("Escape");
    await expect(site.locator(dialog)).toBeHidden();
  }
});

test("everything works from a keyboard", async ({ site }) => {
  await site.keyboard.press("Tab");
  await expect(site.locator(".skip-link")).toBeFocused();
  await site.keyboard.press("Enter");
  await expect(site.locator("#main")).toBeFocused();

  await site.keyboard.press("Control+K");
  await site.locator("#search-input").fill("jpmo");
  await site.keyboard.press("Enter");
  await expect(site.locator("h1")).toHaveText("JPMorgan Chase");

  await site.locator("#tab-over").focus();
  await site.keyboard.press("ArrowRight");
  await expect(site.locator("#tab-about")).toBeFocused();
  await expect(site.locator("#tab-about")).toHaveAttribute("aria-selected", "true");
  await site.keyboard.press("End");
  await expect(site.locator("#tab-news")).toBeFocused();
});

test("a screen reader hears each new page", async ({ site }) => {
  await visit(site, "visa");
  await expect(site.locator("#announcer")).toHaveText("Visa | Finance League");
  await expect(site).toHaveTitle("Visa | Finance League");
});

test("controls are big enough to tap", async ({ site }) => {
  await site.setViewportSize({ width: 390, height: 844 });
  for (const route of ROUTES) {
    await visit(site, route);
    const small = await site.evaluate(() =>
      [...document.querySelectorAll("button, select, input, .button, nav a")]
        .filter((element) => element.checkVisibility() && !element.closest(".visually-hidden, [hidden]"))
        .map((element) => [element, element.getBoundingClientRect()])
        .filter(([, { width, height }]) => width > 0 && (width < 24 || height < 24)) // WCAG 2.2, 2.5.8
        .map(
          ([element, { width, height }]) =>
            `${element.className || element.id || element.textContent.trim()} ${width}x${height}`,
        ),
    );
    expect.soft(small, route).toEqual([]);
  }
});
