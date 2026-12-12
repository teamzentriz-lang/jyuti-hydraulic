import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findAlternateDiskFile,
  isPlaceholderStorageKey,
  parseMigrateArgs,
  sha256Buffer,
  summarizeReport,
  emptyReport,
} from "@/lib/storage/migrate-helpers";

test("parseMigrateArgs reads dry-run limit batch concurrency", () => {
  const options = parseMigrateArgs([
    "--dry-run",
    "--limit=10",
    "--batch=5",
    "--concurrency=3",
    "--inventory",
  ]);
  assert.equal(options.dryRun, true);
  assert.equal(options.limit, 10);
  assert.equal(options.batchSize, 5);
  assert.equal(options.concurrency, 3);
  assert.equal(options.inventory, true);
  assert.equal(options.resume, true);
});

test("parseMigrateArgs caps concurrency", () => {
  const options = parseMigrateArgs(["--concurrency=99"]);
  assert.equal(options.concurrency, 8);
});

test("isPlaceholderStorageKey detects placeholders", () => {
  assert.equal(isPlaceholderStorageKey("library/x.png", "/placeholders/product.svg"), true);
  assert.equal(isPlaceholderStorageKey("placeholders/product.svg", "/uploads/x"), true);
  assert.equal(isPlaceholderStorageKey("wordpress/2024/01/a.jpg", "/uploads/wordpress/2024/01/a.jpg"), false);
});

test("sha256Buffer is stable", () => {
  assert.equal(sha256Buffer(Buffer.from("abc")), sha256Buffer(Buffer.from("abc")));
  assert.notEqual(sha256Buffer(Buffer.from("abc")), sha256Buffer(Buffer.from("abd")));
});

test("findAlternateDiskFile matches basename across folders", () => {
  const files = [
    {
      absolutePath: "/tmp/wordpress/catalogue/97785039-x-e-catalogue.pdf",
      relativeKey: "wordpress/catalogue/97785039-x-e-catalogue.pdf",
      size: 10,
      extension: ".pdf",
    },
  ];
  const found = findAlternateDiskFile(
    "wordpress/library/97785039-x-e-catalogue.pdf",
    "97785039-x",
    files,
  );
  assert.equal(found?.relativeKey, "wordpress/catalogue/97785039-x-e-catalogue.pdf");
});

test("summarizeReport counts statuses", () => {
  const report = emptyReport(parseMigrateArgs(["--dry-run"]));
  report.rows.push(
    {
      id: "1",
      storageKey: "a",
      filename: "a.jpg",
      mimeType: "image/jpeg",
      size: 10,
      localPath: null,
      existingUrl: "/uploads/a",
      proposedUrl: "https://cdn.example.com/a",
      status: "would_migrate",
    },
    {
      id: "2",
      storageKey: "b",
      filename: "b.jpg",
      mimeType: "image/jpeg",
      size: 20,
      localPath: null,
      existingUrl: "/uploads/b",
      proposedUrl: "https://cdn.example.com/b",
      status: "missing_local",
    },
  );
  summarizeReport(report);
  assert.equal(report.summary.wouldMigrate, 1);
  assert.equal(report.summary.missingLocal, 1);
  assert.equal(report.summary.estimatedUploadBytes, 10);
});
