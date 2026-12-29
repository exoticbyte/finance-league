import { reportProblem } from "./report.js";

// Some embedded browsers block the clipboard, so this falls back to selecting the text.
const copyBySelection = (text) => {
  const field = document.createElement("textarea");
  field.value = text;
  // Inside an open dialog, because nothing outside one can be selected.
  (document.querySelector("dialog[open]") || document.body).append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  return copied;
};

/** Copies text and says whether it worked. */
export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    reportProblem("clipboard blocked, copying by selection", error);
    return copyBySelection(text);
  }
};
