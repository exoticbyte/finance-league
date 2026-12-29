// The few browser features the data and game modules touch, so they can run in Node.
// The team data is the real thing: run "npm run data" first.
import { readFileSync } from "node:fs";

const data = readFileSync(new URL("../../build/site-data.json", import.meta.url), "utf8");
const saved = new Map();
const element = () => ({ textContent: "", innerHTML: "", style: {}, dataset: {}, setAttribute() {} });

globalThis.window = globalThis;
globalThis.innerWidth = 1280;
globalThis.location = { hash: "" };
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
globalThis.localStorage = {
  getItem: (key) => saved.get(key) ?? null,
  setItem: (key, value) => saved.set(key, String(value)),
  removeItem: (key) => saved.delete(key),
};
globalThis.document = {
  hidden: false,
  getElementById: (id) => (id === "data" ? { textContent: data } : element()),
  querySelector: element,
  querySelectorAll: () => [],
  createElement: element,
  addEventListener() {},
};
