import { accountService } from "../../accounts/service.js";
import {
  cleanName,
  createProfile,
  deleteProfile,
  levelName,
  logIn,
  logOut,
  saveProfile,
} from "../../games/profile.js";
import { CREST_COLORS, CREST_PATTERNS, EMBLEMS, SIGNING_BONUS } from "../../games/rules.js";
import { session } from "../../games/state.js";
import { KEEP_GOING } from "../../lib/clicks.js";
import { find } from "../../lib/dom.js";
import { isPublicSite } from "../../lib/environment.js";
import { html, render } from "../../lib/html.js";
import { page } from "../../lib/page.js";
import { clubCrest, clubInitials, clubShield } from "../../ui/club-crest.js";
import { segmentedControl } from "../../ui/controls.js";
import { ACCOUNT_FORMS, submitAccountForm } from "./account-forms.js";
import { perkTable } from "./perks.js";

// The account window: signing up, logging in, and editing, leaving or deleting a profile.
const dialog = find("#club");
const nameField = find("#club-name");
const nameError = find("#club-name-error");
const roleField = find("#club-role");

// ---- The crest maker ----

const emblemButton = ([name, path, isLine], index) => {
  const { e: chosen } = session.profile;
  const mark = path
    ? html`<svg viewBox="-32 -32 64 64" aria-hidden="true">
        <path
          d="${path}"
          fill="${isLine ? "none" : "currentColor"}"
          stroke="${isLine ? "currentColor" : "none"}"
          stroke-width="5"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
      </svg>`
    : clubInitials();
  return html`<button
    type="button"
    data-crest-emblem="${index}"
    aria-pressed="${chosen === index}"
    aria-label="${path ? name : `${clubInitials()}, initials`}"
    title="${name}"
  >
    ${mark}
  </button>`;
};

const renderCrestMaker = () => {
  const { c: color, s: pattern } = session.profile;
  render(find("#club-preview"), clubCrest());
  render(
    find("#club-colors"),
    CREST_COLORS.map(
      (option, index) =>
        html`<button
          type="button"
          data-crest-color="${option}"
          aria-label="Color ${index + 1}"
          aria-pressed="${color === option}"
          style="background:${option}"
        ></button>`,
    ),
  );
  render(
    find("#club-patterns"),
    CREST_PATTERNS.map(
      (name, index) =>
        html`<button type="button" data-crest-pattern="${index}" aria-pressed="${pattern === index}">
          ${name}
        </button>`,
    ),
  );
  render(find("#club-emblems"), EMBLEMS.map(emblemButton));
};

const changeCrest = (part, value, selector) => {
  session.profile[part] = value;
  renderCrestMaker();
  find(selector).focus();
};

// ---- Logging in ----

const savedCard = () => {
  const saved = session.savedElsewhere;
  return saved
    ? html`<button type="button" class="saved-club" data-log-back-in>
        ${clubShield(saved.name, saved.c, saved.s, saved.e)}<span
          ><b class="display">${saved.name}</b><small>${levelName(saved.won)}</small></span
        ><em>Log In</em>
      </button>`
    : "";
};

const loginForm = () => savedCard() || html`<p class="note">No saved account in this browser</p>`;

// ---- Opening ----

const benefits = () =>
  html`<details class="perks-details" ${innerWidth > 700 ? "open" : ""}>
    <summary>Account Benefits</summary>
    ${perkTable()}
  </details>`;

const closeButton = () => html`<button class="button" data-close>Continue as Guest</button>`;

const signUpButtons = () =>
  html`<button class="button primary" data-create-club>Create Account</button>${closeButton()}`;

const memberButtons = () =>
  html`<button class="button primary" data-close>Save</button
    ><button class="button" data-log-out>Log Out</button
    ><button class="text-button" data-delete-club>Delete Account</button>`;

// What each version of the window shows. With an account service, signing up and logging in are
// forms of their own. Without one, a profile is a name and a crest kept in this browser.
const MODES = {
  ...(accountService
    ? ACCOUNT_FORMS
    : {
        signUp: { title: "Sign Up", hasCrest: true, extra: benefits, buttons: signUpButtons },
        logIn: { title: "Log In", form: loginForm, buttons: closeButton },
      }),
  edit: { title: "Edit Profile", hasCrest: true, buttons: memberButtons },
};

const showNameError = (text) => {
  nameError.textContent = text;
  if (text) nameField.setAttribute("aria-invalid", "true");
  else nameField.removeAttribute("aria-invalid");
};

const modeSwitch = (mode) =>
  segmentedControl(
    "club-mode",
    mode,
    [
      ["signUp", "Sign Up"],
      ["logIn", "Log In"],
    ],
    "Sign Up or Log In",
  );

const showMode = (mode, text) => {
  const { title, hasCrest, form, extra, buttons } = MODES[mode];
  const hasSwitch = mode === "signUp" || mode === "logIn";
  dialog.dataset.mode = mode;
  dialog.classList.toggle("compact", !hasCrest);
  find("#club-title").textContent = title;
  find("#club-title").classList.toggle("visually-hidden", hasSwitch); // the switch says it
  find("#club-form").hidden = !hasCrest;
  render(find("#club-modes"), hasSwitch ? modeSwitch(mode) : "");
  render(find("#club-login"), form ? form(text) : "");
  render(find("#club-extra"), extra ? extra() : "");
  render(find("#club-footer"), buttons ? buttons() : "");
  showNameError("");
  find(".club-scroll").scrollTop = 0;
};

const savedWhere = () => {
  if (session.account) return `Signed in as ${session.account.email}`;
  return session.cloudDoc ? "Saved to Your Account" : "Saved in This Browser";
};

export const openClubDialog = (mode) => {
  if (find("#intro").open) find("#intro").close();
  nameField.value = session.profile.name;
  roleField.value = session.profile.pos;
  find("#club-saved").textContent = savedWhere();
  find("#club-public").hidden = isPublicSite; // there's no leaderboard to be public on
  renderCrestMaker();
  showMode(mode);
  if (!dialog.open) dialog.showModal();
  find("#club-login button, #club-login input")?.focus();
  if (MODES[mode].hasCrest) nameField.focus();
};

// ---- Buttons ----

const finish = () => {
  for (const open of [dialog, find("#intro")]) if (open.open) open.close();
  page.redraw();
};

const create = (button) => {
  const name = cleanName(nameField.value);
  if (name.length < 2) {
    nameField.focus();
    showNameError("Enter at least two characters");
    find(".club-scroll").scrollTop = 0;
    return;
  }
  // A new profile takes the place of the one that was logged out of, so ask first.
  if (session.savedElsewhere && !button.dataset.sure) {
    button.dataset.sure = "1";
    button.textContent = `Replace ${session.savedElsewhere.name}?`;
    return;
  }
  createProfile(name);
  finish();
  page.notify({ coins: `+${SIGNING_BONUS}`, text: `Welcome, ${session.profile.name}` });
};

const enter = (profile) => {
  logIn(profile);
  nameField.value = profile.name; // closing the window saves whatever is in this field
  finish();
  page.notify(`Welcome back, ${profile.name}`);
};

const logOutAndClose = async (button) => {
  button.disabled = true;
  button.textContent = "Saving";
  try {
    await logOut();
    finish();
  } catch {
    button.disabled = false;
    button.textContent = "Log Out";
    page.notify("Couldn’t save your profile. You are still logged in.", "bad");
  }
};

const confirmDelete = async (button) => {
  if (!button.dataset.sure) {
    button.dataset.sure = "1";
    button.textContent = "Permanently Delete?";
    return;
  }
  button.disabled = true;
  try {
    await deleteProfile();
    nameField.value = "";
    finish();
    page.notify("Account deleted");
  } catch {
    button.disabled = false;
    page.notify("Couldn’t delete your account. Try again.", "bad");
  }
};

export const clubClicks = {
  "[data-join]": () => openClubDialog("signUp"),
  "[data-log-in]": () => openClubDialog("logIn"),
  "[data-club-mode]": ({ dataset }) => {
    showMode(dataset.clubMode);
    find(`[data-club-mode="${dataset.clubMode}"]`)?.focus();
  },
  "[data-close-account]": () => {
    dialog.close();
    return KEEP_GOING;
  },
  "[data-log-back-in]": () => enter(session.savedElsewhere),
  "[data-edit-club]": () => openClubDialog(session.profile.m ? "edit" : "signUp"),
  "[data-create-club]": create,
  "[data-log-out]": logOutAndClose,
  "[data-delete-club]": confirmDelete,
  "[data-crest-color]": ({ dataset }) =>
    changeCrest("c", dataset.crestColor, `[data-crest-color="${dataset.crestColor}"]`),
  "[data-crest-pattern]": ({ dataset }) =>
    changeCrest("s", Number(dataset.crestPattern), `[data-crest-pattern="${dataset.crestPattern}"]`),
  "[data-crest-emblem]": ({ dataset }) =>
    changeCrest("e", Number(dataset.crestEmblem), `[data-crest-emblem="${dataset.crestEmblem}"]`),
};

const saveOnClose = () => {
  const { profile } = session;
  if (!find("#club-form").hidden) profile.pos = roleField.value.trim().slice(0, 40);
  profile.name = profile.m ? cleanName(nameField.value) || profile.name : "";
  saveProfile();
  page.redrawPlay();
};

export const startClubDialog = () => {
  dialog.addEventListener("close", saveOnClose);
  dialog.addEventListener("submit", (event) => {
    event.preventDefault();
    submitAccountForm(event.target, showMode, () => dialog.close());
  });
  nameField.addEventListener("input", () => {
    if (cleanName(nameField.value).length > 1) showNameError("");
    session.profile.name = nameField.value.slice(0, 22);
    render(find("#club-preview"), clubCrest());
  });
};
