// Runs database/accounts.sql in a real PostgreSQL and tries to get at someone else's account.
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";

const [ANA, BEN] = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
let database;

// The parts of a Supabase project the file builds on.
const SUPABASE = `
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_app_meta_data jsonb, created_at timestamptz DEFAULT now(), last_sign_in_at timestamptz);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.uid', true), '')::uuid $$;
  GRANT USAGE ON SCHEMA auth, public TO anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
  INSERT INTO auth.users (id, email) VALUES ('${ANA}', 'ana@example.com'), ('${BEN}', 'ben@example.com');`;

const as = (role, id, query) =>
  database.transaction(async (session) => {
    await session.query("SELECT set_config('request.uid', $1, true)", [id]);
    await session.exec(`SET LOCAL ROLE ${role}`);
    return (await session.query(query)).rows;
  });

const save = (id, name) =>
  `INSERT INTO profiles (id, saved, saved_at) VALUES ('${id}', '{"name": "${name}", "f": ["visa"]}', 1)
   ON CONFLICT (id) DO UPDATE SET saved = excluded.saved`;

before(async () => {
  database = new PGlite();
  await database.exec(SUPABASE);
  await database.exec(readFileSync("database/accounts.sql", "utf8"));
  await as("authenticated", ANA, save(ANA, "Ana"));
  await as("authenticated", BEN, save(BEN, "Ben"));
});

test("people see and change only their own profile", async () => {
  const seen = await as("authenticated", ANA, "SELECT saved ->> 'name' AS name FROM profiles");
  assert.deepEqual(seen, [{ name: "Ana" }]);
  await as("authenticated", ANA, `UPDATE profiles SET saved = '{"name": "Mine"}' WHERE id = '${BEN}'`);
  await assert.rejects(as("authenticated", ANA, save(BEN, "Mine")), /row-level security/);
  await assert.rejects(as("authenticated", ANA, `UPDATE profiles SET id = '${BEN}'`));
  assert.deepEqual(await as("authenticated", BEN, "SELECT saved ->> 'name' AS name FROM profiles"), [
    { name: "Ben" },
  ]);
});

test("visitors who aren't signed in get nothing", async () => {
  await assert.rejects(as("anon", "", "SELECT * FROM profiles"), /permission denied/);
  await assert.rejects(as("anon", "", "SELECT delete_account()"), /permission denied/);
});

test("the member list is out of reach of the website", async () => {
  await assert.rejects(as("authenticated", ANA, "SELECT * FROM private.members"), /permission denied/);
  const { rows } = await database.query(
    "SELECT email, display_name, teams_followed FROM private.members ORDER BY email",
  );
  assert.deepEqual(rows[0], { email: "ana@example.com", display_name: "Ana", teams_followed: 1 });
});

test("oversized and malformed profiles are refused", async () => {
  await assert.rejects(as("authenticated", ANA, `UPDATE profiles SET saved = '[]'`), /check constraint/);
  const huge = "SELECT string_agg(md5(n::text), '') FROM generate_series(1, 9000) n";
  await assert.rejects(
    as("authenticated", ANA, `UPDATE profiles SET saved = jsonb_build_object('name', (${huge}))`),
    /check constraint/,
  );
});

test("deleting an account removes the sign-in and the profile, and nobody else's", async () => {
  await as("authenticated", ANA, "SELECT delete_account()");
  const { rows } = await database.query(
    "SELECT email, (SELECT count(*)::int FROM profiles) AS profiles FROM auth.users",
  );
  assert.deepEqual(rows, [{ email: "ben@example.com", profiles: 1 }]);
});
