import "dotenv/config";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { media } from "@/db/schema";
import { createStorageProviderForRecord } from "@/lib/storage/factory";
import { LocalStorageProvider } from "@/lib/storage/local-provider";
import {
  emptyReport,
  findAlternateDiskFile,
  isPlaceholderStorageKey,
  mapPool,
  parseMigrateArgs,
  sha256Buffer,
  summarizeReport,
  walkUploadFiles,
  type DiskFile,
  type MigrationReport,
  type MigrationRowResult,
} from "@/lib/storage/migrate-helpers";
import { readFile } from "fs/promises";
import { R2StorageProvider, readR2ConfigFromEnv } from "@/lib/storage/r2-provider";

function printSummary(report: MigrationReport) {
  const s = report.summary;
  console.log("\n=== Migration summary ===");
  console.log(`Local DB records:     ${s.localRecords}`);
  console.log(`Processed:            ${s.processed}`);
  console.log(`Would migrate:        ${s.wouldMigrate}`);
  console.log(`Migrated:             ${s.migrated}`);
  console.log(`Already on R2:        ${s.alreadyOnR2}`);
  console.log(`Missing local:        ${s.missingLocal}`);
  console.log(`Conflicts:            ${s.conflicts}`);
  console.log(`Failed:               ${s.failed}`);
  console.log(`Placeholders skipped: ${s.skippedPlaceholder}`);
  console.log(`Verified OK:          ${s.verifiedOk}`);
  console.log(`Verify failed:        ${s.verifyFailed}`);
  console.log(`Upload bytes (est.):  ${(s.estimatedUploadBytes / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Orphan disk files:    ${s.orphanDiskFiles}`);
  console.log(`Excluded disk files:  ${s.excludedDiskFiles}`);
}

async function writeReports(report: MigrationReport) {
  const reportsDir = path.join(process.cwd(), "reports");
  await mkdir(reportsDir, { recursive: true });
  const stamp = report.generatedAt.replaceAll(":", "-");
  const jsonPath = path.join(reportsDir, `r2-migration-${stamp}.json`);
  const mdPath = path.join(reportsDir, `r2-migration-${stamp}.md`);
  const latestJson = path.join(reportsDir, "r2-migration-latest.json");
  const latestMd = path.join(reportsDir, "r2-migration-latest.md");

  const json = JSON.stringify(report, null, 2);
  await writeFile(jsonPath, json, "utf8");
  await writeFile(latestJson, json, "utf8");

  const lines = [
    `# R2 migration report`,
    ``,
    `Generated: ${report.generatedAt}`,
    ``,
    `## Options`,
    ``,
    "```json",
    JSON.stringify(report.options, null, 2),
    "```",
    ``,
    `## Summary`,
    ``,
    `| Metric | Value |`,
    `| --- | ---: |`,
    `| Local DB records | ${report.summary.localRecords} |`,
    `| Processed | ${report.summary.processed} |`,
    `| Would migrate | ${report.summary.wouldMigrate} |`,
    `| Migrated | ${report.summary.migrated} |`,
    `| Already on R2 | ${report.summary.alreadyOnR2} |`,
    `| Missing local | ${report.summary.missingLocal} |`,
    `| Conflicts | ${report.summary.conflicts} |`,
    `| Failed | ${report.summary.failed} |`,
    `| Placeholders skipped | ${report.summary.skippedPlaceholder} |`,
    `| Verified OK | ${report.summary.verifiedOk} |`,
    `| Verify failed | ${report.summary.verifyFailed} |`,
    `| Estimated upload MB | ${(report.summary.estimatedUploadBytes / (1024 * 1024)).toFixed(2)} |`,
    `| Orphan disk files | ${report.summary.orphanDiskFiles} |`,
    `| Excluded disk files | ${report.summary.excludedDiskFiles} |`,
    ``,
    `## Failures / conflicts / missing`,
    ``,
  ];

  const notable = report.rows.filter((row) =>
    ["failed", "conflict_size_mismatch", "missing_local", "verify_failed"].includes(row.status),
  );
  if (!notable.length) {
    lines.push("_None_");
  } else {
    lines.push(`| Status | Media ID | Storage key | Error |`);
    lines.push(`| --- | --- | --- | --- |`);
    for (const row of notable) {
      lines.push(`| ${row.status} | ${row.id} | \`${row.storageKey}\` | ${row.error ?? ""} |`);
    }
  }

  lines.push(``, `## Orphan disk files (no matching media.storage_key)`, ``);
  if (!report.orphans.length) {
    lines.push("_None_");
  } else {
    lines.push(`| Relative key | Size (bytes) |`);
    lines.push(`| --- | ---: |`);
    for (const file of report.orphans.slice(0, 200)) {
      lines.push(`| \`${file.relativeKey}\` | ${file.size} |`);
    }
    if (report.orphans.length > 200) {
      lines.push(``, `_…and ${report.orphans.length - 200} more (see JSON report)._`);
    }
  }

  lines.push(``, `## Excluded paths`, ``);
  if (!report.excluded.length) {
    lines.push("_None_");
  } else {
    for (const item of report.excluded.slice(0, 50)) {
      lines.push(`- \`${item.path}\` — ${item.reason}`);
    }
    if (report.excluded.length > 50) {
      lines.push(`- …and ${report.excluded.length - 50} more`);
    }
  }

  const md = `${lines.join("\n")}\n`;
  await writeFile(mdPath, md, "utf8");
  await writeFile(latestMd, md, "utf8");

  console.log(`\nWrote ${jsonPath}`);
  console.log(`Wrote ${mdPath}`);
  console.log(`Updated reports/r2-migration-latest.(json|md)`);
}

async function inventoryDisk(report: MigrationReport, dbKeys: Set<string>) {
  const root = path.join(
    process.cwd(),
    process.env.LOCAL_STORAGE_PATH?.replace(/\\/g, "/").replace(/^\.\//, "") ?? "public/uploads",
  );
  const { files, excluded } = await walkUploadFiles(root);
  report.excluded.push(...excluded.map((item) => ({ path: item.path, reason: item.reason })));
  report.orphans = files.filter((file) => !dbKeys.has(file.relativeKey));
  console.log(`Disk media files under ${root}: ${files.length}`);
  console.log(`Orphans (on disk, not in DB keys): ${report.orphans.length}`);
  console.log(`Excluded: ${excluded.length}`);
  return { root, files };
}

async function migrateLocalRows(options: ReturnType<typeof parseMigrateArgs>) {
  const db = getDb();
  const local = createStorageProviderForRecord("local") as LocalStorageProvider;
  const r2 = new R2StorageProvider(readR2ConfigFromEnv());
  const report = emptyReport(options);

  console.log(options.dryRun ? "DRY RUN — no R2 uploads or DB writes\n" : "Media migration started\n");
  console.log(`R2 bucket configured (name redacted in logs). Public URL host is used for media.url.`);
  console.log(`Batch=${options.batchSize} concurrency=${options.concurrency}${options.limit ? ` limit=${options.limit}` : ""}\n`);

  const rows = await db
    .select({
      id: media.id,
      storageKey: media.storageKey,
      storageDriver: media.storageDriver,
      url: media.url,
      mimeType: media.mimeType,
      filename: media.filename,
      size: media.size,
    })
    .from(media)
    .where(eq(media.storageDriver, "local"));

  report.summary.localRecords = rows.length;
  console.log(`Total local records: ${rows.length}`);

  const dbKeys = new Set(rows.map((row) => row.storageKey));
  // Also include all media keys for orphan detection
  const allKeys = await db.select({ storageKey: media.storageKey }).from(media);
  for (const row of allKeys) dbKeys.add(row.storageKey);

  const { files: diskFiles } = await inventoryDisk(report, dbKeys);

  let eligible = rows;
  if (options.limit) eligible = rows.slice(0, options.limit);

  const results = await mapPool(eligible, options.concurrency, async (row): Promise<MigrationRowResult> => {
    const proposedUrl = r2.getUrl(row.storageKey);
    const base: MigrationRowResult = {
      id: row.id,
      storageKey: row.storageKey,
      filename: row.filename,
      mimeType: row.mimeType,
      size: row.size,
      localPath: null,
      existingUrl: row.url,
      proposedUrl,
      status: "failed",
    };

    try {
      if (isPlaceholderStorageKey(row.storageKey, row.url)) {
        return { ...base, status: "placeholder_skip" };
      }

      const localPath = local.absolutePathForKey(row.storageKey);
      let existsLocally = await local.exists(row.storageKey);
      let alternate: DiskFile | null = null;
      base.localPath = existsLocally ? localPath : null;

      const remote = await r2.head(row.storageKey);

      if (!existsLocally) {
        alternate = findAlternateDiskFile(row.storageKey, row.id, diskFiles);
        if (alternate) {
          existsLocally = true;
          base.localPath = alternate.absolutePath;
        }
      }

      if (!existsLocally) {
        if (remote) {
          // Object already on R2 but DB still says local — safe to sync metadata only
          if (!options.dryRun && !options.inventory) {
            await db
              .update(media)
              .set({
                storageDriver: "r2",
                url: proposedUrl,
                updatedAt: new Date(),
              })
              .where(eq(media.id, row.id));
          }
          return {
            ...base,
            status: "already_on_r2_synced",
            error: options.dryRun
              ? "Local missing; R2 object present (would sync DB)"
              : "Local missing; synced DB to existing R2 object",
            size: remote.contentLength ?? row.size,
          };
        }
        return { ...base, status: "missing_local", error: "Local file not found." };
      }

      // Prefer live disk size over possibly stale DB size
      const bytes = alternate
        ? await readFile(alternate.absolutePath)
        : await local.getObject(row.storageKey);
      base.size = bytes.length;
      base.localSha256 = sha256Buffer(bytes);

      if (remote) {
        if (typeof remote.contentLength === "number" && remote.contentLength !== bytes.length) {
          return {
            ...base,
            status: "conflict_size_mismatch",
            error: `R2 size ${remote.contentLength} != local ${bytes.length}; refused to overwrite`,
          };
        }

        if (!options.dryRun && !options.inventory) {
          await db
            .update(media)
            .set({
              storageDriver: "r2",
              url: proposedUrl,
              updatedAt: new Date(),
            })
            .where(eq(media.id, row.id));
        }
        return { ...base, status: "skipped_size_match" };
      }

      if (options.dryRun || options.inventory) {
        return { ...base, status: "would_migrate" };
      }

      await r2.upload({
        body: bytes,
        mimeType: row.mimeType || "application/octet-stream",
        originalName: row.storageKey.split("/").pop() ?? row.filename ?? "file",
        storageKey: row.storageKey,
      });

      const verified = await r2.head(row.storageKey);
      if (!verified) throw new Error("Upload verification failed (HEAD miss).");
      if (typeof verified.contentLength === "number" && verified.contentLength !== bytes.length) {
        throw new Error(
          `Upload verification failed (size ${verified.contentLength} != ${bytes.length}).`,
        );
      }

      await db
        .update(media)
        .set({
          storageDriver: "r2",
          url: proposedUrl,
          updatedAt: new Date(),
        })
        .where(eq(media.id, row.id));

      return { ...base, status: "migrated" };
    } catch (error) {
      return {
        ...base,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  });

  report.rows.push(...results);
  return { report, r2, local, db };
}

async function verifyR2Rows(options: ReturnType<typeof parseMigrateArgs>) {
  const db = getDb();
  const r2 = new R2StorageProvider(readR2ConfigFromEnv());
  const report = emptyReport(options);

  console.log("VERIFY — checking media rows with storage_driver=r2\n");

  let rows = await db
    .select({
      id: media.id,
      storageKey: media.storageKey,
      url: media.url,
      mimeType: media.mimeType,
      filename: media.filename,
      size: media.size,
    })
    .from(media)
    .where(eq(media.storageDriver, "r2"));

  if (options.limit) rows = rows.slice(0, options.limit);
  report.summary.localRecords = rows.length;

  const results = await mapPool(rows, options.concurrency, async (row): Promise<MigrationRowResult> => {
    const proposedUrl = r2.getUrl(row.storageKey);
    try {
      const remote = await r2.head(row.storageKey);
      if (!remote) {
        return {
          id: row.id,
          storageKey: row.storageKey,
          filename: row.filename,
          mimeType: row.mimeType,
          size: row.size,
          localPath: null,
          existingUrl: row.url,
          proposedUrl,
          status: "verify_failed",
          error: "R2 object missing",
        };
      }
      if (typeof remote.contentLength === "number" && typeof row.size === "number" && remote.contentLength !== row.size) {
        return {
          id: row.id,
          storageKey: row.storageKey,
          filename: row.filename,
          mimeType: row.mimeType,
          size: row.size,
          localPath: null,
          existingUrl: row.url,
          proposedUrl,
          status: "verify_failed",
          error: `Size mismatch DB ${row.size} vs R2 ${remote.contentLength}`,
        };
      }
      return {
        id: row.id,
        storageKey: row.storageKey,
        filename: row.filename,
        mimeType: row.mimeType,
        size: remote.contentLength ?? row.size,
        localPath: null,
        existingUrl: row.url,
        proposedUrl,
        status: "verified_ok",
      };
    } catch (error) {
      return {
        id: row.id,
        storageKey: row.storageKey,
        filename: row.filename,
        mimeType: row.mimeType,
        size: row.size,
        localPath: null,
        existingUrl: row.url,
        proposedUrl,
        status: "verify_failed",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  });

  report.rows.push(...results);
  return report;
}

async function main() {
  const options = parseMigrateArgs(process.argv.slice(2));

  // Validate R2 config early (does not log secrets)
  readR2ConfigFromEnv();

  if (options.verify && !options.dryRun && !options.inventory) {
    const report = summarizeReport(await verifyR2Rows(options));
    printSummary(report);
    await writeReports(report);
    const failed = report.summary.verifyFailed;
    await closeDb();
    if (failed > 0) process.exitCode = 1;
    return;
  }

  // Inventory with dry-run semantics when --inventory is set alone
  const effective = options.inventory
    ? { ...options, dryRun: true }
    : options;

  const { report } = await migrateLocalRows(effective);
  summarizeReport(report);
  printSummary(report);
  await writeReports(report);

  if (options.verify) {
    console.log("\n--- Follow-up verify of R2 rows ---\n");
    const verifyReport = summarizeReport(await verifyR2Rows(options));
    printSummary(verifyReport);
    await writeReports(verifyReport);
    if (verifyReport.summary.verifyFailed > 0) process.exitCode = 1;
  }

  const hardFailures = report.summary.failed + report.summary.conflicts;
  if (!options.dryRun && !options.inventory && hardFailures > 0) {
    console.log("\nMigration completed with errors.");
    process.exitCode = 1;
  } else if (options.dryRun || options.inventory) {
    console.log("\nDry run / inventory complete — no DB or R2 mutations from upload path.");
  } else {
    console.log("\nMigration completed.");
    console.log("Local files were NOT deleted. Set STORAGE_PROVIDER=r2 after verifying the site.");
  }

  await closeDb();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
