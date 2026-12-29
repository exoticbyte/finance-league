import { html } from "./html.js";

export const find = (selector, root = document) => root.querySelector(selector);

export const findAll = (selector, root = document) => [...root.querySelectorAll(selector)];

/** A link that opens in a new tab, or just the text when there is no safe address for it. */
export const externalLink = (url, text) =>
  /^https:\/\//.test(url || "")
    ? html`<a class="source-link" href="${url}" rel="noopener" target="_blank">${text}</a>`
    : text;

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** Smooth scrolling, unless the visitor's device asks for less motion. */
export const scrollBehavior = () => (reducedMotion.matches ? "auto" : "smooth");
