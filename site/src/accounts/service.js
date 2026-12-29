// Accounts on the public site. Supabase checks who someone is (Google, or an email address and
// password) and keeps one saved profile per account, which only its owner can read. The table and
// its rules are in database/accounts.sql, the address of the service in site/account-service.json.
import { find } from "../lib/dom.js";

const readSettings = () => {
  try {
    return JSON.parse(find('meta[name="account-service"]')?.content || "null");
  } catch {
    return null;
  }
};

/** { url, key, email: whether email sign-up is on }, or null where there are no accounts. */
export const accountService = readSettings();

const SESSION_KEY = "fl-session";

let onChange = () => {};
let connection;

/** The library loads the first time someone signs in or comes back, so guests never download it. */
const connect = () => {
  connection ||= import("@supabase/auth-js").then(({ AuthClient }) => {
    const auth = new AuthClient({
      url: `${accountService.url}/auth/v1`,
      headers: { apikey: accountService.key },
      storageKey: SESSION_KEY,
      flowType: "pkce",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    });
    // The library holds a lock while it calls back, so anything that needs it has to wait a moment.
    auth.onAuthStateChange((event, session) => setTimeout(() => onChange(event, session?.user)));
    return auth;
  });
  return connection;
};

const homeAddress = () => location.origin + location.pathname;

// ---- Errors, in words ----

const MESSAGES = {
  invalid_credentials: "Incorrect email or password",
  email_not_confirmed: "Confirm your email address to log in",
  user_already_exists: "An account with this email already exists",
  email_exists: "An account with this email already exists",
  weak_password: "Choose a stronger password",
  same_password: "Choose a password you haven’t used before",
  email_address_invalid: "Enter a valid email address",
  signup_disabled: "New accounts are not available right now",
  over_email_send_rate_limit: "Too many attempts. Try again in a few minutes.",
  over_request_rate_limit: "Too many attempts. Try again in a few minutes.",
};

/** Runs one request and returns { data } or { error: words to show }. */
const attempt = async (action) => {
  try {
    const { data, error } = await action(await connect());
    if (!error) return { data };
    return { error: MESSAGES[error.code] || "Something went wrong. Try again." };
  } catch {
    return { error: "Can’t reach the server. Check your connection." };
  }
};

// ---- Signing up, in and out ----

export const continueWithGoogle = () =>
  attempt((auth) => auth.signInWithOAuth({ provider: "google", options: { redirectTo: homeAddress() } }));

export const signUp = (email, password) =>
  attempt((auth) => auth.signUp({ email, password, options: { emailRedirectTo: homeAddress() } }));

export const signIn = (email, password) => attempt((auth) => auth.signInWithPassword({ email, password }));

export const sendPasswordReset = (email) =>
  attempt((auth) => auth.resetPasswordForEmail(email, { redirectTo: homeAddress() }));

export const changePassword = (password) => attempt((auth) => auth.updateUser({ password }));

export const signOut = () => attempt((auth) => auth.signOut({ scope: "local" }));

/** Watches for someone signing in or out, and picks up where a returning visitor left off. */
export const watchAccount = (receive) => {
  onChange = receive;
  const cameBack = /[?&](code|error)=/.test(location.search);
  if (cameBack || localStorage.getItem(SESSION_KEY)) connect();
};

// ---- The saved profile ----

const request = async (path, options = {}) => {
  const auth = await connect();
  const { data } = await auth.getSession();
  const response = await fetch(`${accountService.url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: accountService.key,
      Authorization: `Bearer ${data.session?.access_token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(`the account service answered ${response.status}`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
};

/** Where one account's profile is kept. A copy is { s: the profile as text, at: when it was saved }. */
export const profileStore = (userId) => ({
  read: async () => {
    const [row] = await request(`profiles?select=saved,saved_at&id=eq.${userId}`);
    return row ? { s: JSON.stringify(row.saved), at: Number(row.saved_at) } : null;
  },
  set: ({ s, at }) =>
    request("profiles", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ id: userId, saved: JSON.parse(s), saved_at: at }),
    }),
  /** Deletes the account itself. The profile goes with it. */
  delete: async () => {
    await request("rpc/delete_account", { method: "POST", body: "{}" });
    await signOut();
  },
});
