// Markup helpers. Every template tagged with html`...` escapes what is put into
// it, so a company name or a headline can never turn into code on the page.
// Only another html`...` value is inserted as markup.

class Markup {
  constructor(text) {
    this.text = text;
  }

  // Gluing markup together with + would turn it into plain text and show the
  // tags on the page. Failing loudly here makes that mistake easy to find.
  [Symbol.toPrimitive]() {
    throw new TypeError("Put markup inside html`...` instead of joining it with +");
  }
}

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ENTITIES[character]);

const toText = (value) => {
  if (value === null || value === undefined) return "";
  if (value instanceof Markup) return value.text;
  if (Array.isArray(value)) return value.map(toText).join("");
  return escapeHtml(value);
};

export const html = (parts, ...values) =>
  new Markup(parts.reduce((text, part, index) => text + toText(values[index - 1]) + part));

/** Joins pieces of markup with a plain separator, such as ", ". */
export const joinHtml = (pieces, separator) => new Markup(pieces.map(toText).join(escapeHtml(separator)));

/** The list, or the fallback when there is nothing in it to show. */
export const listOr = (pieces, fallback) => (pieces.some((piece) => piece !== "") ? pieces : fallback);

/** Replaces what is inside an element. */
export const render = (element, content) => {
  element.innerHTML = toText(content);
};

/** Reuses markup that is already part of the page. Never pass outside text to this. */
export const markupOf = (element) => new Markup(element.outerHTML);
