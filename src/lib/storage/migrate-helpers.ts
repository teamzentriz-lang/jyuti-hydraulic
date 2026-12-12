import { createHash } from "crypto";
import { createReadStream } from "fs";
import { access, readdir, stat } from "fs/promises";
import path from "path";

export type MigrateCliOptions = {
  dryRun: boolean;
  verify: boolean;
  inventory: boolean;
  resume: boolean;
  limit?: number;
  batchSize: number;
  concurrency: number;
};

export type DiskFile = {
  absolutePath: string;
  relativeKey: string;
  size: number;
  extension: string;
};

export type MigrationRowStatus =
  | "would_migrate"
  | "migrated"
  | "already_on_r2_synced"
  | "skipped_size_match"
  | "conflict_size_mismatch"
  | "missing_local"
  | "placeholder_skip"
  | "failed"
  | "verified_ok"
  | "verify_failed";

export type MigrationRowResult = {
  id: string;
  storageKey: string;
  filename: string;
  mimeType: string;
  size: number | null;
  localPath: string | null;
  existingUrl: string;
  proposedUrl: string;
  status: MigrationRowStatus;
  error?: string;
  localSha256?: string;
};

export type MigrationReport = {
  generatedAt: string;
  options: MigrateCliOptions;
  summary: {
    localRecords: number;
    processed: number;
    migrated: number;
    alreadyOnR2: number;
    wouldMigrate: number;
    missingLocal: number;
    conflicts: number;
    failed: number;
    skippedPlaceholder: number;
    verifiedOk: number;
    verifyFailed: number;
    estimatedUploadBytes: number;
    orphanDiskFiles: number;
    excludedDiskFiles: number;
  };
  rows: MigrationRowResult[];
  orphans: DiskFile[];
  excluded: { path: string; reason: string }[];
};

const DEFAULT_BATCH = 25;
const DEFAULT_CONCURRENCY = 2;

export function parseMigrateArgs(argv: string[]): MigrateCliOptions {
  const dryRun = argv.includes("--dry-run");
  const verify = argv.includes("--verify");
  const inventory = argv.includes("--inventory");
  const resume = argv.includes("--resume") || !argv.includes("--no-resume");
  const limitArg = argv.find((arg) => arg.startsWith("--limit="));
  const batchArg = argv.find((arg) => arg.startsWith("--batch="));
  const concurrencyArg = argv.find((arg) => arg.startsWith("--concurrency="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : undefined;
  const batchSize = batchArg ? Number(batchArg.split("=")[1]) : DEFAULT_BATCH;
  const concurrency = concurrencyArg ? Number(concurrencyArg.split("=")[1]) : DEFAULT_CONCURRENCY;

  return {
    dryRun,
    verify,
    inventory,
    resume,
    limit: Number.isFinite(limit) && limit && limit > 0 ? limit : undefined,
    batchSize: Number.isFinite(batchSize) && batchSize > 0 ? batchSize : DEFAULT_BATCH,
    concurrency: Number.isFinite(concurrency) && concurrency > 0 ? Math.min(concurrency, 8) : DEFAULT_CONCURRENCY,
  };
}

export function isPlaceholderStorageKey(storageKey: string, url: string) {
  if (url.startsWith("/placeholders/")) return true;
  if (storageKey.startsWith("placeholders/")) return true;
  return false;
}

/** When DB storageKey path drifted, find the same basename (or media id) under uploads. */
export function findAlternateDiskFile(
  storageKey: string,
  mediaId: string,
  diskFiles: DiskFile[],
): DiskFile | null {
  const base = storageKey.split("/").pop();
  if (base) {
    const byBase = diskFiles.find(
      (file) => file.relativeKey === base || file.relativeKey.endsWith(`/${base}`),
    );
    if (byBase) return byBase;
  }
  return diskFiles.find((file) => file.relativeKey.includes(mediaId)) ?? null;
}

export function sha256Buffer(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function sha256File(absolutePath: string) {
  return new Promise<string>((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(absolutePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

export async function pathExists(absolutePath: string) {
  try {
    await access(absolutePath);
    return true;
  } catch {
    return false;
  }
}

const MEDIA_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".svg",
  ".pdf",
  ".mp4",
  ".webm",
  ".mov",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
]);

export async function walkUploadFiles(rootDir: string): Promise<{ files: DiskFile[]; excluded: { path: string; reason: string }[] }> {
  const absoluteRoot = path.resolve(rootDir);
  const files: DiskFile[] = [];
  const excluded: { path: string; reason: string }[] = [];

  async function walk(dir: string) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") {
          excluded.push({ path: absolute, reason: "Excluded directory" });
          continue;
        }
        await walk(absolute);
        continue;
      }
      if (!entry.isFile()) continue;
      if (entry.name === ".gitkeep") {
        excluded.push({ path: absolute, reason: "Git keep file" });
        continue;
      }
      const extension = path.extname(entry.name).toLowerCase();
      if (!MEDIA_EXTENSIONS.has(extension)) {
        excluded.push({ path: absolute, reason: `Unsupported extension ${extension || "(none)"}` });
        continue;
      }
      const info = await stat(absolute);
      const relativeKey = path.relative(absoluteRoot, absolute).split(path.sep).join("/");
      files.push({
        absolutePath: absolute,
        relativeKey,
        size: info.size,
        extension,
      });
    }
  }

  await walk(absoluteRoot);
  return { files, excluded };
}

export async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;

  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, Math.max(items.length, 1)) }, () => run());
  await Promise.all(runners);
  return results;
}

export function emptyReport(options: MigrateCliOptions): MigrationReport {
  return {
    generatedAt: new Date().toISOString(),
    options,
    summary: {
      localRecords: 0,
      processed: 0,
      migrated: 0,
      alreadyOnR2: 0,
      wouldMigrate: 0,
      missingLocal: 0,
      conflicts: 0,
      failed: 0,
      skippedPlaceholder: 0,
      verifiedOk: 0,
      verifyFailed: 0,
      estimatedUploadBytes: 0,
      orphanDiskFiles: 0,
      excludedDiskFiles: 0,
    },
    rows: [],
    orphans: [],
    excluded: [],
  };
}

export function summarizeReport(report: MigrationReport) {
  const summary = { ...report.summary };
  summary.processed = report.rows.length;
  summary.migrated = report.rows.filter((row) => row.status === "migrated").length;
  summary.alreadyOnR2 = report.rows.filter((row) => row.status === "already_on_r2_synced" || row.status === "skipped_size_match").length;
  summary.wouldMigrate = report.rows.filter((row) => row.status === "would_migrate").length;
  summary.missingLocal = report.rows.filter((row) => row.status === "missing_local").length;
  summary.conflicts = report.rows.filter((row) => row.status === "conflict_size_mismatch").length;
  summary.failed = report.rows.filter((row) => row.status === "failed").length;
  summary.skippedPlaceholder = report.rows.filter((row) => row.status === "placeholder_skip").length;
  summary.verifiedOk = report.rows.filter((row) => row.status === "verified_ok").length;
  summary.verifyFailed = report.rows.filter((row) => row.status === "verify_failed").length;
  summary.estimatedUploadBytes = report.rows
    .filter((row) => row.status === "would_migrate" || row.status === "migrated")
    .reduce((sum, row) => sum + (row.size ?? 0), 0);
  summary.orphanDiskFiles = report.orphans.length;
  summary.excludedDiskFiles = report.excluded.length;
  report.summary = summary;
  return report;
}
