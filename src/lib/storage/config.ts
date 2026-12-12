import { CmsError } from "@/db/errors";
import { readR2ConfigFromEnv, type R2Config } from "@/lib/storage/r2-provider";
import type { StorageDriver } from "@/lib/storage/types";

export const REGISTERED_STORAGE_PROVIDERS = ["local", "r2"] as const;

export type StorageConfigSource = "STORAGE_PROVIDER" | "STORAGE_DRIVER" | "default";

export type StorageConfigResolution = {
  driver: StorageDriver;
  source: StorageConfigSource;
};

function normalizeEnvValue(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim().toLowerCase();
  return trimmed.length ? trimmed : undefined;
}

function parseRegisteredProvider(raw: string): StorageDriver {
  if (raw === "local" || raw === "r2") return raw;
  throw new CmsError(
    `Unsupported storage provider "${raw}". Supported values: ${REGISTERED_STORAGE_PROVIDERS.join(", ")}.`,
  );
}

/**
 * Central storage provider resolution.
 *
 * Precedence:
 * 1. STORAGE_PROVIDER (preferred)
 * 2. STORAGE_DRIVER (legacy alias)
 * 3. default → local
 *
 * If both are set to different values, resolution fails (no silent pick).
 */
export function resolveStorageConfig(
  env: NodeJS.ProcessEnv = process.env,
): StorageConfigResolution {
  const provider = normalizeEnvValue(env.STORAGE_PROVIDER);
  const driverAlias = normalizeEnvValue(env.STORAGE_DRIVER);

  if (provider && driverAlias && provider !== driverAlias) {
    const message =
      `Storage configuration conflict: STORAGE_PROVIDER="${provider}" and STORAGE_DRIVER="${driverAlias}" disagree. ` +
      `Set both to the same value (local or r2), or remove STORAGE_DRIVER and keep STORAGE_PROVIDER.`;
    console.error(`[storage] ${message}`);
    throw new CmsError(message);
  }

  if (provider) {
    return { driver: parseRegisteredProvider(provider), source: "STORAGE_PROVIDER" };
  }
  if (driverAlias) {
    return { driver: parseRegisteredProvider(driverAlias), source: "STORAGE_DRIVER" };
  }
  return { driver: "local", source: "default" };
}

export function resolveStorageProviderName(env: NodeJS.ProcessEnv = process.env): StorageDriver {
  return resolveStorageConfig(env).driver;
}

/** Validates R2 env without logging secrets. Throws CmsError when incomplete. */
export function assertR2EnvConfigured(env: NodeJS.ProcessEnv = process.env): R2Config {
  return readR2ConfigFromEnv(env);
}

/**
 * When the active provider is R2, require a complete R2 config.
 * Never falls back to local storage.
 */
export function assertStorageReadyForUploads(env: NodeJS.ProcessEnv = process.env): StorageDriver {
  const { driver } = resolveStorageConfig(env);
  if (driver === "r2") {
    assertR2EnvConfigured(env);
  }
  return driver;
}

/**
 * Production boot / readiness check: if R2 is selected, credentials must be present.
 * Local development is unchanged when STORAGE_PROVIDER is unset or local.
 */
export function assertProductionStorageConfig(env: NodeJS.ProcessEnv = process.env): void {
  if ((env.NODE_ENV ?? process.env.NODE_ENV) !== "production") return;
  const { driver } = resolveStorageConfig(env);
  if (driver === "r2") {
    assertR2EnvConfigured(env);
  }
}
