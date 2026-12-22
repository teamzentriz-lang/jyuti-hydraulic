import assert from "node:assert/strict";
import { statSync } from "node:fs";
import test from "node:test";
import snapshot from "../../src/db/wordpress-dec22.json";
import { normalizePath } from "../../src/lib/paths";

test("December WordPress snapshot has unique routes, dates and packaged covers", () => {
  const byId = new Map(snapshot.dates.map(row => [row.id, row]));
  assert.equal(byId.size, 395);
  assert.equal(new Set(snapshot.dates.map(row => row.path)).size, 395);
  assert.equal(byId.get(9467)?.stamp.slice(0, 10), "2024-04-01");
  assert.equal(new Set(snapshot.articles.map(row => row.path)).size, 28);
  for (const { id, path, stamp, body, cover, size } of snapshot.articles) {
    assert.deepEqual(byId.get(id), { id, path, stamp });
    assert.equal(normalizePath(path), path);
    assert.ok(body && !/<script\b/i.test(body));
    assert.equal(statSync(`public/brand/wp-posts/${cover}.webp`).size, size);
  }
});

test("City and Export fixes keep a separate SEO entry per URL", () => {
  const rows = snapshot.geo;
  assert.equal(new Set(rows.map(row => row.path)).size, 895);
  assert.equal(rows.filter(row => row.path.startsWith("city/")).length, 875);
  assert.equal(rows.filter(row => row.path.startsWith("exports/")).length, 20);
  const surat = rows.find(row => row.id === 17749);
  assert.match(surat?.summary ?? "", /3 hp.*surat/i);
  assert.doesNotMatch(surat?.summary ?? "", /bihar/i);
});
