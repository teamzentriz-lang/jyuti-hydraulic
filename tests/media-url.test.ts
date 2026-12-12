import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isWordPressUploadUrl,
  mediaDeliveryUrl,
  resolveMediaApiDelivery,
  r2PublicObjectUrl,
} from "@/lib/media-url";

test("mediaDeliveryUrl prefers R2/CDN https over WordPress legacy", () => {
  const url = mediaDeliveryUrl({
    id: "f8541006-48e4-4fb0-9ac6-f58ea37aa9d3",
    url: "https://pub-90435c255e76480fa0f8d1cef7fcd7d3.r2.dev/wordpress/2024/08/f8541006-19.png",
    legacyUrl: "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png",
  });
  assert.match(url, /r2\.dev/);
  assert.doesNotMatch(url, /wp-content/);
});

test("mediaDeliveryUrl uses /api/media/{id} for relative local urls instead of legacy", () => {
  const id = "f8541006-48e4-4fb0-9ac6-f58ea37aa9d3";
  const url = mediaDeliveryUrl({
    id,
    url: "/uploads/wordpress/2024/08/file.png",
    legacyUrl: "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png",
  });
  assert.equal(url, `/api/media/${id}`);
});

test("mediaDeliveryUrl ignores WordPress url field when media id exists", () => {
  const id = "f8541006-48e4-4fb0-9ac6-f58ea37aa9d3";
  const url = mediaDeliveryUrl({
    id,
    url: "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png",
    legacyUrl: "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png",
  });
  assert.equal(url, `/api/media/${id}`);
});

test("mediaDeliveryUrl keeps brand assets", () => {
  assert.equal(
    mediaDeliveryUrl({ id: "x", url: "/brand/logo.jpg" }),
    "/brand/logo.jpg",
  );
});

test("mediaDeliveryUrl falls back to legacy only without media id", () => {
  assert.equal(
    mediaDeliveryUrl({
      id: "",
      url: "",
      legacyUrl: "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png",
    }),
    "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png",
  );
});

test("isWordPressUploadUrl detects upload paths", () => {
  assert.equal(isWordPressUploadUrl("https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png"), true);
  assert.equal(isWordPressUploadUrl("https://cdn.example.com/wordpress/2024/08/19.png"), false);
});

test("API delivery for R2 never selects WordPress legacyUrl", () => {
  const wp = "https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png";
  const r2 = "https://pub-90435c255e76480fa0f8d1cef7fcd7d3.r2.dev/wordpress/2024/08/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3-19.png";
  const decision = resolveMediaApiDelivery({
    storageDriver: "r2",
    url: r2,
    storageKey: "wordpress/2024/08/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3-19.png",
    legacyUrl: wp,
  });
  assert.deepEqual(decision, { kind: "r2-redirect", url: r2 });
  assert.equal(
    r2PublicObjectUrl(
      "wordpress/2024/08/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3-19.png",
      wp,
      "https://pub-90435c255e76480fa0f8d1cef7fcd7d3.r2.dev",
    ),
    r2,
  );
});
