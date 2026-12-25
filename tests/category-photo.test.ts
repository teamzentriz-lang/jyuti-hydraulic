import assert from "node:assert/strict";
import test from "node:test";
import { categoryLeadPhoto } from "../src/lib/cms/page-photos";

const src = "/api/media/e505467b-6ed8-44c0-a2e1-72c6bce34517";
const img = '<img src="' + src + '" alt="" />';

test("a standalone category photo moves to the gallery once", () => {
  const intro = "<p>Waste Paper Corrugated Box Baling Press Machine</p>";
  const rest = '<p>Specifications</p><a href="/products/">' + img + "</a>";
  assert.deepEqual(categoryLeadPhoto(intro + img + rest), { src, body: intro + rest });
});

test("linked, captioned and external photos stay in the article", () => {
  for (const html of ['<a href="/">' + img + "</a>", "<figure>" + img + "</figure>", '<img src="/icon.svg">', ""]) {
    assert.equal(categoryLeadPhoto(html), null);
  }
});
