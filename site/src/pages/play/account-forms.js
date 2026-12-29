import {
  accountService,
  changePassword,
  continueWithGoogle,
  sendPasswordReset,
  signIn,
  signUp,
} from "../../accounts/service.js";
import { find } from "../../lib/dom.js";
import { html } from "../../lib/html.js";
import { page } from "../../lib/page.js";

// The forms for real accounts: Google, or an email address and password.
const SHORTEST_PASSWORD = 8;

const emailField = () =>
  html`<div>
    <label for="account-email">Email</label>
    <input id="account-email" name="email" type="email" autocomplete="email" required />
  </div>`;

const passwordField = (label, autocomplete) =>
  html`<div>
    <label for="account-password">${label}</label>
    <input
      id="account-password"
      name="password"
      type="password"
      autocomplete="${autocomplete}"
      minlength="${autocomplete === "new-password" ? SHORTEST_PASSWORD : 1}"
      required
    />
  </div>`;

const errorLine = html`<p class="field-error" id="account-error" role="alert"></p>`;

const submitButton = (name) => html`<button class="button primary" type="submit">${name}</button>`;

const googleButton = html`<form data-account="google">
  <button class="button google-button" type="submit">Continue with Google</button>
</form>`;

const legalLine = html`<p class="account-legal">
  By continuing, you agree to the <a href="#terms" data-close-account>Terms</a> and
  <a href="#privacy" data-close-account>Privacy Policy</a>.
</p>`;

/** Google first, then the email form when email sign-up is on. */
const withGoogle = (emailForm) =>
  html`${googleButton}${
    accountService.email
      ? html`<p class="account-or"><span>or</span></p>
          ${emailForm}`
      : errorLine
  }${legalLine}`;

const signUpForm = () =>
  withGoogle(
    html`<form class="account-form" data-account="signUp">
      ${emailField()}${passwordField(`Password, at least ${SHORTEST_PASSWORD} characters`, "new-password")}
      ${errorLine}${submitButton("Create Account")}
    </form>`,
  );

const logInForm = () =>
  withGoogle(
    html`<form class="account-form" data-account="logIn">
      ${emailField()}${passwordField("Password", "current-password")}${errorLine}
      <div class="account-row">
        ${submitButton("Log In")}<button class="text-button" type="button" data-club-mode="forgot">
          Forgot Password?
        </button>
      </div>
    </form>`,
  );

const forgotForm = () =>
  html`<form class="account-form" data-account="forgot">
    ${emailField()}${errorLine}
    <div class="account-row">
      ${submitButton("Send Reset Link")}<button class="text-button" type="button" data-club-mode="logIn">
        Back to Log In
      </button>
    </div>
  </form>`;

const newPasswordForm = () =>
  html`<form class="account-form" data-account="newPassword">
    ${passwordField(`New Password, at least ${SHORTEST_PASSWORD} characters`, "new-password")}${errorLine}
    ${submitButton("Update Password")}
  </form>`;

const checkEmail = (email) =>
  html`<p class="account-sent">We sent a link to <b>${email}</b>. Open it to continue.</p>
    <button class="button" data-close>Done</button>`;

/** The versions of the account window that these forms fill. See MODES in club-dialog.js. */
export const ACCOUNT_FORMS = {
  signUp: { title: "Sign Up", form: signUpForm },
  logIn: { title: "Log In", form: logInForm },
  forgot: { title: "Reset Password", form: forgotForm },
  newPassword: { title: "New Password", form: newPasswordForm },
  checkEmail: { title: "Check Your Email", form: checkEmail },
};

// ---- Sending them ----

// Each returns { error } to show, or does what comes next.
const SEND = {
  google: () => continueWithGoogle(), // leaves the page
  signUp: async ({ email, password }, showMode) => {
    const { data, error } = await signUp(email, password);
    if (error) return { error };
    if (!data.session) showMode("checkEmail", email);
    return { isDone: !!data.session };
  },
  logIn: async ({ email, password }) => {
    const { error } = await signIn(email, password);
    return { error, isDone: !error };
  },
  forgot: async ({ email }, showMode) => {
    const { error } = await sendPasswordReset(email);
    if (!error) showMode("checkEmail", email);
    return { error };
  },
  newPassword: async ({ password }) => {
    const { error } = await changePassword(password);
    if (!error) page.notify("Password updated");
    return { error, isDone: !error };
  },
};

export const submitAccountForm = async (form, showMode, close) => {
  const button = find('[type="submit"]', form);
  const showError = (text = "") => (find("#account-error").textContent = text);
  showError();
  button.disabled = true;
  const { error, isDone } = await SEND[form.dataset.account](
    Object.fromEntries(new FormData(form)),
    showMode,
  );
  button.disabled = false;
  if (error) showError(error);
  if (isDone) close();
};
