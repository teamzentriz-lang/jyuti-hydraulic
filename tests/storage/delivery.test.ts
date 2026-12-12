import assert from "node:assert/strict";
import { test } from "node:test";
import {
  localLegacyFallbackUrl,
  resolveMediaApiDelivery,
  r2PublicObjectUrl,
} from "@/lib/media-url";

const r2Id = "f8541006-48e4-4fb0-9ac6-f58ea37aa9d3";
const r2Key = `wordpress/2024/08/${r2Id}-19.png`;
const r2Url = `https://pub-example.r2.dev/${r2Key}`;
const wpUrl = "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png";

test("existing R2 record delivery redirects to R2 public URL", () => {
  const decision = resolveMediaApiDelivery({
    storageDriver: "r2",
    url: r2Url,
    storageKey: r2Key,
    legacyUrl: wpUrl,
  });
  assert.deepEqual(decision, { kind: "r2-redirect", url: r2Url });
  if (decision.kind === "r2-redirect") {
    assert.doesNotMatch(decision.url, /wp-content/i);
  }
});

test("existing local record delivery streams locally (not R2)", () => {
  const decision = resolveMediaApiDelivery({
    storageDriver: "local",
    url: "/uploads/library/file.png",
    storageKey: "library/file.png",
    legacyUrl: wpUrl,
  });
  assert.equal(decision.kind, "local-stream");
});

test("R2 record with legacy WordPress URL must not redirect to WordPress", () => {
  // Stored url still WP (legacy metadata) — public base + key must be used.
  const built = r2PublicObjectUrl(r2Key, wpUrl, "https://pub-example.r2.dev");
  assert.equal(built, r2Url);
  assert.doesNotMatch(built ?? "", /wp-content/i);

  // When the row already has an R2 absolute url, delivery ignores legacyUrl entirely.
  const decision = resolveMediaApiDelivery({
    storageDriver: "r2",
    url: r2Url,
    storageKey: r2Key,
    legacyUrl: wpUrl,
  });
  assert.equal(decision.kind, "r2-redirect");
  if (decision.kind === "r2-redirect") {
    assert.equal(decision.url, r2Url);
    assert.doesNotMatch(decision.url, /wp-content/i);
  }
});

test("r2PublicObjectUrl returns null without public base when stored url is WordPress", () => {
  assert.equal(r2PublicObjectUrl(r2Key, wpUrl, undefined), null);
  assert.equal(r2PublicObjectUrl(r2Key, wpUrl, ""), null);
});

test("local legacy fallback is available only for local missing objects", () => {
  assert.equal(localLegacyFallbackUrl(wpUrl), wpUrl);
  assert.equal(localLegacyFallbackUrl(null), null);
});
