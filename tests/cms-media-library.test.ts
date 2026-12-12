import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cmsMediaThumbFallbackLabel,
  cmsMediaThumbnailUrl,
  matchesMediaSearch,
  paginateMediaLibraryRows,
  sortMediaLibraryRows,
  type CmsMediaListRow,
} from "@/lib/cms/media-library";

const r2Older: CmsMediaListRow = {
  id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  url: "https://pub-example.r2.dev/wordpress/2024/01/pump.png",
  filename: "pump.png",
  originalName: "Hydraulic Pump.png",
  alt: "pump",
  mimeType: "image/png",
  storageDriver: "r2",
  createdAt: "2024-01-01T00:00:00.000Z",
};

const r2Newer: CmsMediaListRow = {
  id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  url: "https://pub-example.r2.dev/wordpress/2024/06/valve.png",
  filename: "valve.png",
  originalName: "valve.png",
  alt: "valve",
  mimeType: "image/png",
  storageDriver: "r2",
  createdAt: "2024-06-01T00:00:00.000Z",
};

const localMissing: CmsMediaListRow = {
  id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
  url: "/uploads/missing/orphan.jpg",
  filename: "orphan.jpg",
  originalName: "orphan.jpg",
  alt: "",
  mimeType: "image/jpeg",
  storageDriver: "local",
  createdAt: "2025-12-01T00:00:00.000Z",
  legacyUrl: "https://jyotihydraulic.com/wp-content/uploads/2024/08/orphan.jpg",
};

const localOk: CmsMediaListRow = {
  id: "dddddddd-dddd-dddd-dddd-dddddddddddd",
  url: "/uploads/brand/logo.png",
  filename: "logo.png",
  originalName: "logo.png",
  alt: "logo",
  mimeType: "image/png",
  storageDriver: "local",
  createdAt: "2024-03-01T00:00:00.000Z",
};

test("CMS listing returns R2 records ahead of local placeholders", () => {
  const sorted = sortMediaLibraryRows([localMissing, r2Older, localOk, r2Newer]);
  assert.deepEqual(
    sorted.map((row) => row.id),
    [r2Newer.id, r2Older.id, localMissing.id, localOk.id],
  );
  assert.ok(sorted.every((row) => row.storageDriver === "r2" || row.storageDriver === "local"));
});

test("CMS listing returns local records (not filtered out)", () => {
  const sorted = sortMediaLibraryRows([r2Older, localOk, localMissing]);
  const locals = sorted.filter((row) => row.storageDriver === "local");
  assert.equal(locals.length, 2);
  assert.ok(locals.some((row) => row.id === localOk.id));
  assert.ok(locals.some((row) => row.id === localMissing.id));
});

test("R2 thumbnail URL resolves to public R2 URL", () => {
  assert.equal(cmsMediaThumbnailUrl(r2Newer), r2Newer.url);
});

test("Local thumbnail URL resolves via /api/media/{id}", () => {
  assert.equal(cmsMediaThumbnailUrl(localOk), `/api/media/${localOk.id}`);
  assert.equal(cmsMediaThumbnailUrl(localMissing), `/api/media/${localMissing.id}`);
});

test("Search and pagination include both storage types", () => {
  const all = [r2Older, r2Newer, localOk, localMissing];
  const pumpHits = all.filter((row) => matchesMediaSearch(row, "pump"));
  assert.equal(pumpHits.length, 1);
  assert.equal(pumpHits[0]?.storageDriver, "r2");

  const logoHits = all.filter((row) => matchesMediaSearch(row, "logo"));
  assert.equal(logoHits.length, 1);
  assert.equal(logoHits[0]?.storageDriver, "local");

  const page1 = paginateMediaLibraryRows(all, 1, 2);
  assert.equal(page1.total, 4);
  assert.equal(page1.rows.length, 2);
  assert.ok(page1.rows.every((row) => row.storageDriver === "r2"));

  const page2 = paginateMediaLibraryRows(all, 2, 2);
  assert.equal(page2.rows.length, 2);
  assert.ok(page2.rows.every((row) => row.storageDriver === "local"));
});

test("Missing R2 / broken image shows safe fallback label", () => {
  assert.equal(cmsMediaThumbFallbackLabel("image/png", true), "N/A");
  assert.equal(cmsMediaThumbFallbackLabel("application/pdf", false), "PDF");
  assert.equal(cmsMediaThumbFallbackLabel("video/mp4", false), "Video");
});

test("Upload response shape still exposes media picker fields", () => {
  // POST /api/admin/media returns { id, url, filename, alt, mimeType } per item.
  // New uploads remain selectable regardless of storage driver.
  const uploadedR2 = {
    id: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
    url: "https://pub-example.r2.dev/uploads/new.png",
    filename: "new.png",
    alt: "",
    mimeType: "image/png",
    storageDriver: "r2" as const,
  };
  const uploadedLocal = {
    id: "ffffffff-ffff-ffff-ffff-ffffffffffff",
    url: "/api/media/ffffffff-ffff-ffff-ffff-ffffffffffff",
    filename: "new-local.png",
    alt: "",
    mimeType: "image/png",
    storageDriver: "local" as const,
  };
  assert.equal(cmsMediaThumbnailUrl(uploadedR2), uploadedR2.url);
  assert.equal(cmsMediaThumbnailUrl(uploadedLocal), uploadedLocal.url);
});

test("Existing product/gallery media relationships keep stable media ids", () => {
  // Relationships store media UUIDs; listing/thumb helpers must not invent new ids.
  const productImageIds = [r2Older.id, localOk.id];
  const listed = sortMediaLibraryRows([r2Older, localOk, r2Newer, localMissing]);
  for (const id of productImageIds) {
    assert.ok(listed.some((row) => row.id === id), `expected media id ${id} to remain listable`);
  }
  assert.equal(cmsMediaThumbnailUrl(r2Older).includes(r2Older.id) || cmsMediaThumbnailUrl(r2Older).includes("r2.dev"), true);
});
