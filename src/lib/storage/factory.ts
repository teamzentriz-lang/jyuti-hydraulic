import { CmsError } from "@/db/errors";
import {
  assertR2EnvConfigured,
  resolveStorageProviderName,
} from "@/lib/storage/config";
import { LocalStorageProvider } from "@/lib/storage/local-provider";
import { R2StorageProvider } from "@/lib/storage/r2-provider";
import type { StorageDriver, StorageProvider } from "@/lib/storage/types";

export { resolveStorageProviderName, resolveStorageConfig } from "@/lib/storage/config";

export function currentStorageDriver(): StorageDriver {
  return resolveStorageProviderName();
}

/**
 * Build a provider for the active global setting, or for a specific per-record driver.
 * When `r2` is requested, missing/invalid R2 env throws — never silently uses local.
 */
export function createStorageProvider(driver: StorageDriver = resolveStorageProviderName()): StorageProvider {
  if (driver === "r2") {
    const config = assertR2EnvConfigured();
    return new R2StorageProvider(config);
  }
  if (driver !== "local") {
    throw new CmsError(`Unsupported storage driver "${String(driver)}".`);
  }
  const root = process.env.LOCAL_STORAGE_PATH?.replace(/\\/g, "/").replace(/^\.\//, "") ?? "public/uploads";
  const urlBase = process.env.LOCAL_STORAGE_URL ?? "/uploads";
  return new LocalStorageProvider(root, urlBase);
}

/** Per-media-row provider — uses the row's storage_driver, not the global env default. */
export function createStorageProviderForRecord(driver: StorageDriver): StorageProvider {
  return createStorageProvider(driver);
}
