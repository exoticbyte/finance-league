// Real accounts, against a stand-in for the sign-in service that keeps everything in memory.
import { expect, test as base, visit } from "./support.js";

const SERVICE = "https://accounts.test";
const SETTINGS = JSON.stringify({ url: SERVICE, key: "public-key", email: true });

/** The two things about Supabase the site relies on: who is signed in, and one saved row each. */
const startService = async (context) => {
  const users = new Map(); // email -> { id, email, password, name }
  const rows = new Map(); // id -> row
  const add = (email, password, name) => {
    const user = {
      id: `00000000-0000-4000-8000-${String(users.size + 1).padStart(12, "0")}`,
      email,
      password,
      name,
    };
    users.set(email, user);
    return user;
  };
  const session = ({ id, email, name }) => ({
    access_token: `token-${id}`,
    refresh_token: `refresh-${id}`,
    token_type: "bearer",
    expires_in: 3600,
    user: {
      id,
      email,
      aud: "authenticated",
      app_metadata: {},
      user_metadata: name ? { full_name: name } : {},
    },
  });
  const problem = (status, code) => ({ status, json: { code: status, error_code: code, msg: code } });

  const answer = (request) => {
    const { pathname, searchParams } = new URL(request.url());
    const body = request.postDataJSON?.() || {};
    const caller = (request.headers().authorization || "").replace("Bearer token-", "");
    if (pathname === "/auth/v1/signup") {
      if (users.has(body.email)) return problem(422, "user_already_exists");
      return { json: session(add(body.email, body.password)) };
    }
    if (pathname === "/auth/v1/token") {
      if (searchParams.get("grant_type") === "pkce") return { json: session(users.get("dana@example.com")) };
      const user = users.get(body.email);
      return user?.password === body.password ? { json: session(user) } : problem(400, "invalid_credentials");
    }
    if (pathname === "/auth/v1/recover") return { json: {} };
    if (pathname === "/auth/v1/logout") return { status: 204 };
    if (pathname === "/rest/v1/profiles" && request.method() === "GET") {
      const id = searchParams.get("id").replace("eq.", "");
      return { json: id === caller && rows.has(id) ? [rows.get(id)] : [] };
    }
    if (pathname === "/rest/v1/profiles") {
      expect(body.id).toBe(caller);
      rows.set(body.id, body);
      return { status: 201 };
    }
    if (pathname === "/rest/v1/rpc/delete_account") {
      rows.delete(caller);
      for (const [email, user] of users) if (user.id === caller) users.delete(email);
      return { status: 204 };
    }
    return { status: 404 };
  };

  const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
  await context.route(`${SERVICE}/**`, (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.url().includes("/auth/v1/authorize")) {
      // What Google does: the visitor agrees, and is sent back with a code.
      add("dana@example.com", "", "Dana Reyes");
      const back = new URL(request.url()).searchParams.get("redirect_to");
      return route.fulfill({
        contentType: "text/html",
        body: `<script>location.replace(${JSON.stringify(`${back}?code=abc`)})</script>`,
      });
    }
    return route.fulfill({ headers, ...answer(request) });
  });

  // The page as it is built once the service is set up.
  await context.route(/localhost:8000\/(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const page = (await response.text())
      .replace("connect-src 'self'", `connect-src 'self' ${SERVICE}`)
      .replace("</title>", `</title><meta name="account-service" content='${SETTINGS}' />`);
    await route.fulfill({ response, body: page });
  });
  return { users, rows };
};

const test = base.extend({
  service: [async ({ context }, use) => use(await startService(context)), { auto: true }],
});

const open = async (site, name) => {
  await site.reload(); // the first load came before the service was in place
  await site.locator("#account").getByRole("button", { name }).click();
};

const fill = async (site, email, password) => {
  await site.getByLabel("Email").fill(email);
  await site.getByLabel("Password").fill(password);
};

const logOut = async (site) => {
  await visit(site, "play-profile");
  await site.locator("#main [data-edit-club]").first().click();
  await site.getByRole("button", { name: "Log Out" }).click();
  await expect(site.locator("#account")).toContainText("Sign Up");
};

test("signing up, logging out and logging back in with an email address", async ({ site, service }) => {
  await open(site, "Sign Up");
  await fill(site, "harbor@example.com", "correct horse");
  await site.getByRole("button", { name: "Create Account" }).click();
  await expect(site.locator("#club-title")).toHaveText("Edit Profile"); // a new account picks its name next
  await site.locator("#club-name").fill("Harbor Capital");
  await site.getByRole("button", { name: "Save" }).click();
  await expect(site.locator("#account")).toContainText("Harbor Capital");
  await site.locator("#account a").click();
  await logOut(site);
  expect([...service.rows.values()][0].saved.name).toBe("Harbor Capital");

  await site.locator("#account").getByRole("button", { name: "Log In" }).click();
  await fill(site, "harbor@example.com", "wrong horse");
  await site.locator(".account-form").getByRole("button", { name: "Log In" }).click();
  await expect(site.locator("#account-error")).toHaveText("Incorrect email or password");
  await fill(site, "harbor@example.com", "correct horse");
  await site.locator(".account-form").getByRole("button", { name: "Log In" }).click();
  await expect(site.locator("#account")).toContainText("Harbor Capital");
  await site.reload();
  await expect(site.locator("#account")).toContainText("Harbor Capital");
});

test("continuing with Google creates an account under the visitor's own name", async ({ site, service }) => {
  await open(site, "Sign Up");
  await site.getByRole("button", { name: "Continue with Google" }).click();
  await expect(site.locator("#account")).toContainText("Dana Reyes");
  expect(new URL(site.url()).search).toBe(""); // the code doesn't stay in the address
  await expect.poll(() => service.rows.size).toBe(1);
});

test("one person's profile never reaches the next person on the same computer", async ({ site, service }) => {
  await open(site, "Sign Up");
  await fill(site, "first@example.com", "correct horse");
  await site.getByRole("button", { name: "Create Account" }).click();
  await site.locator("#club-name").fill("First Person");
  await site.getByRole("button", { name: "Save" }).click();
  await logOut(site);
  await site.locator("#account").getByRole("button", { name: "Sign Up" }).click();
  await fill(site, "second@example.com", "correct horse");
  await site.getByRole("button", { name: "Create Account" }).click();
  await expect(site.locator("#club-name")).toHaveValue("second");
  await expect
    .poll(() => [...service.rows.values()].map(({ saved }) => saved.name))
    .toEqual(["First Person", "second"]);
});

test("deleting an account removes it from the service", async ({ site, service }) => {
  await open(site, "Sign Up");
  await fill(site, "gone@example.com", "correct horse");
  await site.getByRole("button", { name: "Create Account" }).click();
  await expect.poll(() => service.rows.size).toBe(1);
  await site.locator("[data-delete-club]").click();
  await site.locator("[data-delete-club]").click();
  await expect(site.locator("#account")).toContainText("Sign Up");
  expect([service.users.size, service.rows.size]).toEqual([0, 0]);
});

test("a forgotten password can be reset", async ({ site }) => {
  await open(site, "Log In");
  await site.getByRole("button", { name: "Forgot Password?" }).click();
  await site.getByLabel("Email").fill("harbor@example.com");
  await site.getByRole("button", { name: "Send Reset Link" }).click();
  await expect(site.locator("#club-login")).toContainText("harbor@example.com");
});

test("guests never download the sign-in library", async ({ site }) => {
  const requests = [];
  site.on("request", (request) => requests.push(request.url()));
  await site.reload();
  await visit(site, "standings");
  expect(requests.filter((url) => url.includes("accounts.test") || /\/module\./.test(url))).toEqual([]);
});
