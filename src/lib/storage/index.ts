export type { StorageDriver, StorageProvider, StoredFile, StoredObject, UploadInput } from "@/lib/storage/types";
export {
  StorageService,
  storageService,
  saveUpload,
  deleteStoredObject,
  readLocalObject,
  storedFilenameFromUpload,
  resetStorageProviderCache,
} from "@/lib/storage/service";
export {
  createStorageProvider,
  createStorageProviderForRecord,
  currentStorageDriver,
  resolveStorageProviderName,
  resolveStorageConfig,
} from "@/lib/storage/factory";
export {
  assertProductionStorageConfig,
  assertR2EnvConfigured,
  assertStorageReadyForUploads,
  REGISTERED_STORAGE_PROVIDERS,
} from "@/lib/storage/config";
export { assertUpload, validateUploadBytes } from "@/lib/storage/validation";
export { assertSafeStorageKey, buildStorageKey, normalizeKeyPrefix, safeFilename } from "@/lib/storage/keys";
export { LocalStorageProvider } from "@/lib/storage/local-provider";
export { R2StorageProvider, readR2ConfigFromEnv } from "@/lib/storage/r2-provider";
