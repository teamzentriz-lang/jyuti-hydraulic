import assert from "node:assert/strict";
import test from "node:test";
import { aboutMediaIds, parseAbout, readAbout, savedAbout } from "../src/lib/cms/about";

const legacy = parseAbout(`
  <h2>Welcome to Jyoti Hydraulic</h2><p>Our workshop</p>
  <img src="/workshop.jpg"><ul><li>Pumps</li></ul>
  <img src="/pump.jpg"><p>Custom equipment</p>
  <h4>Vision</h4><p>Our vision</p><h4>Mission</h4><p>Our mission</p>
  <h2>Our Values</h2><img src="/quality.jpg">
  <h2>We Offer</h2><img src="/service.jpg">
`);

function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries(legacy)) {
    data.set("about." + key, key === "products" ? legacy.products.join("\n")
      : typeof value === "string" ? value : JSON.stringify(value));
  }
  return data;
}

test("WordPress copy and photos survive opening and saving the About Us editor", () => {
  assert.equal(legacy.welcomeImage, "/workshop.jpg");
  assert.equal(legacy.whyImage, "/pump.jpg");
  assert.deepEqual(legacy.values, ["/quality.jpg"]);
  assert.deepEqual(legacy.offers, ["/service.jpg"]);
  assert.equal(legacy.vision, "Our vision");
  assert.equal(legacy.mission, "Our mission");
  assert.deepEqual(readAbout(form()), legacy);
});

test("short edits, removals and ordered image selections survive a JSON round trip", () => {
  const data = form();
  const id = "76f96616-c166-47ee-9f18-218e77a781ef";
  data.set("about.intro", "Welcome.");
  data.set("about.whyImage", "");
  data.set("about.values", JSON.stringify([id, "/quality.jpg"]));
  data.set("about.offers", "[]");
  data.set("about.products", "Power packs\n\nJacks");
  const about = savedAbout(JSON.parse(JSON.stringify({ about: readAbout(data) })));
  assert.equal(about?.intro, "Welcome.");
  assert.equal(about?.whyImage, "");
  assert.deepEqual(about?.products, ["Power packs", "Jacks"]);
  assert.deepEqual(about?.offers, []);
  assert.deepEqual(about?.values, [id, "/quality.jpg"]);
  assert.deepEqual(aboutMediaIds(about), [id]);
});

test("invalid images and broken image lists cannot replace the published content", () => {
  const data = form();
  data.set("about.values", "{");
  assert.throws(() => readAbout(data));
  data.set("about.values", '["javascript:bad"]');
  assert.throws(() => readAbout(data));
  assert.equal(savedAbout({ galleryVideos: [] }), undefined);
});
