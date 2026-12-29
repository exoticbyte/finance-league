// Plays the games the way a visitor would.
import { expect, test, visit } from "./support.js";

const balance = async (page) => Number((await page.locator("#coins b").textContent()).replace(/\D/g, ""));

test.use({ saved: { quotes: true } });

test("a guest creates a club, and it's still there after a reload", async ({ site }) => {
  await visit(site, "play");
  await site.locator("#main [data-join]").first().click();
  await site.locator("[data-create-club]").click(); // too soon: there's no name yet
  await expect(site.locator("#club-name-error")).toHaveText("Enter at least two characters");
  await site.locator("#club-name").fill("Harbor Capital");
  await site.locator("[data-create-club]").click();
  await expect(site.locator("#club")).toBeHidden();
  await expect(site.locator("#account")).toContainText("Harbor Capital");
  const coins = await balance(site);
  await site.reload();
  await expect(site.locator("#account")).toContainText("Harbor Capital");
  expect(await balance(site)).toBe(coins);
});

test("deleting a club takes two presses and leaves nothing behind", async ({ site }) => {
  await visit(site, "play");
  await site.locator("#main [data-join]").first().click();
  await site.locator("#club-name").fill("Harbor Capital");
  await site.locator("[data-create-club]").click();
  await visit(site, "play-profile");
  await site.locator("#main [data-edit-club]").first().click();
  await site.locator("[data-delete-club]").click();
  await expect(site.locator("[data-delete-club]")).toHaveText("Permanently Delete?");
  await site.locator("[data-delete-club]").click();
  await expect(site.locator("#account")).toContainText("Sign Up");
  expect(await site.evaluate(() => localStorage.getItem("fl-club") ?? "")).not.toContain("Harbor");
});

const signUp = async (site, name) => {
  await site.locator("#account [data-join]").click();
  await site.locator("#club-name").fill(name);
  await site.locator("[data-create-club]").click();
};

test("logging out keeps the club, and logging in brings it back", async ({ site }) => {
  await signUp(site, "Harbor Capital");
  const coins = await balance(site);
  await visit(site, "play-profile");
  await site.locator("#main [data-edit-club]").first().click();
  await site.locator("[data-log-out]").click();
  await expect(site.locator("#account")).toContainText("Log In");
  await site.reload(); // it has to survive closing the page
  await site.locator("#account [data-log-in]").click();
  await site.locator("[data-log-back-in]").click();
  await expect(site.locator("#account")).toContainText("Harbor Capital");
  expect(await balance(site)).toBe(coins);
});

test("signing up again asks before replacing the club that was logged out of", async ({ site }) => {
  await signUp(site, "Harbor Capital");
  await visit(site, "play-profile");
  await site.locator("#main [data-edit-club]").first().click();
  await site.locator("[data-log-out]").click();
  await signUp(site, "Second Try");
  await expect(site.locator("[data-create-club]")).toHaveText("Replace Harbor Capital?");
  await site.locator("[data-create-club]").click();
  await expect(site.locator("#account")).toContainText("Second Try");
});

test("opening a company's page adds it to the profile's coverage", async ({ site }) => {
  await signUp(site, "Harbor Capital");
  await visit(site, "goldman-sachs");
  await site.locator("#tab-jobs").click();
  await expect(site.locator(".snapshot")).toContainText("Investment Banks median");
  await expect(site.locator(".apply a").first()).toHaveAttribute("href", /^https:/);
  await visit(site, "jefferies");
  await visit(site, "goldman-sachs");
  await visit(site, "play-profile");
  await expect(site.locator(".coverage-section")).toContainText("2 of 96");
  await expect(site.locator(".coverage")).toContainText("2 of 8");
});

test("the daily bonus can be claimed once", async ({ site }) => {
  await visit(site, "play");
  const before = await balance(site);
  await site.locator("[data-claim]").click();
  expect(await balance(site)).toBeGreaterThan(before);
  await expect(site.locator("[data-claim]")).toHaveCount(0);
});

test("an earnings pick takes coins, and cancelling gives them back", async ({ site }) => {
  await visit(site, "play-gameday");
  const before = await balance(site);
  const row = site.locator('[data-report="jpmorgan"]');
  await row.getByRole("button", { name: "Over" }).click();
  await expect(row).toContainText("Over, 50");
  expect(await balance(site)).toBe(before - 50);
  await row.getByRole("button", { name: "Cancel" }).click();
  expect(await balance(site)).toBe(before);
});

test("a trade from a team page goes the way its button says", async ({ site }) => {
  await visit(site, "visa");
  await site.locator(".quick-call").getByRole("button", { name: "25", exact: true }).click();
  await site.getByRole("button", { name: "Short", exact: true }).click();
  await expect(site.locator(".quick-call")).toContainText("Your Position");
  await expect(site.locator(".quick-call")).toContainText("Short");
  await visit(site, "play-calls");
  await expect(site.locator(".call-list").first()).toContainText("Visa");
});

test("a full five can be locked in", async ({ site }) => {
  await visit(site, "play-five");
  await expect(site.locator("[data-lock-in]")).toBeDisabled();
  for (let spot = 0; spot < 5; spot++) {
    await site.locator("[data-open-spot]").nth(spot).click();
    await site.locator("#spot-list button:not([disabled])").first().click();
  }
  await site.locator("[data-captain]").first().click();
  await expect(site.locator("[data-lock-in]")).toBeEnabled();
  await site.locator("[data-lock-in]").click();
  await expect(site.locator("#main")).toContainText("This Week");
});

test("following a team shows it everywhere at once", async ({ site }) => {
  await visit(site, "visa");
  await site.locator(".team-actions [data-follow]").click();
  await expect(site.locator("#following-count")).toHaveText("1");
  await expect(site.locator('#team-list [data-follow="visa"]')).toHaveAttribute("aria-pressed", "true");
  await visit(site, "following");
  await expect(site.locator("#main .standings-table")).toContainText("Visa");
});

test("sorting, filtering and searching the standings", async ({ site }) => {
  await visit(site, "standings");
  const first = site.locator(".standings-table tbody tr").first();
  await site.locator("[data-sort=revenue]").click();
  await expect(first).toContainText("Berkshire Hathaway");
  await site.getByRole("button", { name: "Fintech" }).click();
  await expect(site.locator("#filter-summary")).toContainText("8 Teams");
  await expect(site.locator(".standings-table thead")).toContainText("League Rank"); // beside the conference's own
  await site.getByRole("button", { name: "Accounting" }).click(); // nobody there is ranked
  await expect(site.locator("#screener-results")).toContainText("Deloitte");
  await site.getByRole("button", { name: "All", exact: true }).click();
  await expect(first).toContainText("Berkshire Hathaway");
  await site.keyboard.press("Control+K");
  await site.locator("#search-input").fill("visa vs mastercard");
  await site.keyboard.press("Enter");
  await expect(site.locator("h1")).toHaveText("Visa against Mastercard");
});

test("a history runs from the first year to the last, and the ticker and bracket answer their buttons", async ({
  site,
}) => {
  await visit(site, "coinbase");
  await site.locator("#tab-about").click();
  const rail = site.locator(".story-rail button");
  const years = (await rail.allTextContents()).map(Number);
  expect(years).toEqual(years.toSorted((a, b) => a - b));
  await site.getByRole("button", { name: "Next chapter" }).click();
  await expect(rail.nth(1)).toHaveAttribute("aria-current", "true");
  await rail.last().click();
  await expect(site.getByRole("button", { name: "Next chapter" })).toBeDisabled();
  await expect(site.locator(".story-chapters li.on .chapter-year")).toHaveText(String(years.at(-1)));
  await site.locator("#ticker-pause").click();
  await expect(site.locator("#ticker")).toHaveClass(/off/);
  await visit(site, "playoffs");
  await site.locator("[data-bracket-game]").first().click();
  await expect(site.locator("#game-detail")).toContainText("Round of 16");
});

test("the introduction opens on a first visit only", async ({ page }) => {
  await page.route(/tradingview/, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#intro")).toBeVisible();
  await page.locator("[data-intro-skip]").click();
  await page.reload();
  await page.waitForTimeout(300);
  await expect(page.locator("#intro")).toBeHidden();
});
