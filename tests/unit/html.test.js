import assert from "node:assert/strict";
import { test } from "node:test";
import { html, joinHtml, listOr } from "../../site/src/lib/html.js";

const ATTACK = `"><img src=x onerror=alert(1)>'&`;

test("outside text can't become markup", () => {
  const { text } = html`<p title="${ATTACK}">${ATTACK}</p>`;
  assert.equal(text.match(/</g).length, 2);
  assert.ok(!text.includes("<img"));
  assert.ok(text.startsWith('<p title="&quot;&gt;&lt;img'));
});

test("markup nests without being escaped twice", () => {
  const items = ["a & b", "c"].map((item) => html`<li>${item}</li>`);
  assert.equal(html`<b>${items}</b>`.text, "<b><li>a &amp; b</li><li>c</li></b>");
});

test("missing values print nothing, and zero prints zero", () => {
  assert.equal(html`[${null}${undefined}${0}]`.text, "[0]");
});

test("joining markup with + fails loudly instead of showing tags", () => {
  assert.throws(() => `${html`<b>x</b>`}`, TypeError);
});

test("joinHtml escapes its separator and any plain text", () => {
  assert.equal(joinHtml([html`<i>a</i>`, "<b>"], " < ").text, "<i>a</i> &lt; &lt;b&gt;");
});

test("listOr falls back when every piece is empty", () => {
  assert.equal(listOr(["", ""], "none"), "none");
  assert.deepEqual(listOr(["", "x"], "none"), ["", "x"]);
});
