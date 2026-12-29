import { teamBySlug } from "../../data/league.js";
import { callSide, saveThesis, thesisOpen } from "../../games/calls.js";
import { saveProfile } from "../../games/profile.js";
import { THESIS_TAGS } from "../../games/rules.js";
import { session } from "../../games/state.js";
import { find, findAll } from "../../lib/dom.js";
import { html, render } from "../../lib/html.js";
import { page } from "../../lib/page.js";

// The note a visitor can attach to a call: why they made it.
let openCallId = "";

const findCall = (id) => session.profile.calls.find((call) => call.id === id);

const openThesis = (id) => {
  const call = findCall(id);
  if (!call || !thesisOpen(call)) return;
  openCallId = id;
  find("#thesis-title").textContent = `${callSide(call)} ${teamBySlug(call.t).name}`;
  find("#thesis-text").value = call.why || "";
  render(
    find("#thesis-drivers"),
    THESIS_TAGS.map(
      (tag) =>
        html`<button type="button" data-driver="${tag}" aria-pressed="${call.tag === tag}">${tag}</button>`,
    ),
  );
  find("#thesis-dialog").showModal();
  find("#thesis-text").focus();
};

const toggleTag = (button) => {
  const turnOn = button.getAttribute("aria-pressed") !== "true";
  for (const tag of findAll("[data-driver]")) tag.setAttribute("aria-pressed", tag === button && turnOn);
};

const closeThesis = () => {
  const call = findCall(openCallId);
  if (call) {
    saveThesis(
      call,
      find("#thesis-text").value,
      find('[data-driver][aria-pressed="true"]')?.dataset.driver || "",
    );
    saveProfile();
  }
  find("#thesis-dialog").close();
  page.redraw();
};

export const thesisClicks = {
  "[data-write-thesis]": (button) => openThesis(button.dataset.writeThesis),
  "[data-driver]": toggleTag,
  "[data-save-thesis]": closeThesis,
};
