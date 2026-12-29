import { session } from "../games/state.js";
import { find } from "../lib/dom.js";
import { html, render } from "../lib/html.js";
import { clubCrest } from "./club-crest.js";

/** Sign Up and Log In, wherever a guest might want them. Someone who has logged out sees Log In first. */
export const accountButtons = (size = "") => {
  const signUp = session.savedElsewhere ? "" : "primary";
  const logIn = session.savedElsewhere ? "primary" : "";
  return html`<span class="account-buttons"
    ><button class="button ${size} ${logIn}" data-log-in>Log In</button
    ><button class="button ${size} ${signUp}" data-join>Sign Up</button></span
  >`;
};

// The club in the header, or the buttons to get one.
export const renderAccountTag = () => {
  const { m: isMember, name } = session.profile;
  render(
    find("#account"),
    isMember
      ? html`<a href="#play-profile" class="account-link" aria-label="${name}, open your profile"
          >${clubCrest()}<b>${name}</b></a
        >`
      : accountButtons(),
  );
};
