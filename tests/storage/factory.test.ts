import assert from "node:assert/strict";
import { test } from "node:test";
import { CmsError } from "@/db/errors";
import {
  assertProductionStorageConfig,
  assertStorageReadyForUploads,
  resolveStorageConfig,
  resolveStorageProviderName,
} from "@/lib/storage/config";
import { createStorageProvider } from "@/lib/storage/factory";
import { LocalStorageProvider } from "@/lib/storage/local-provider";
import { R2StorageProvider } from "@/lib/storage/r2-provider";
import { resetStorageProviderCache } from "@/lib/storage/service";

function withEnv(patch: Record<string, string | undefined>, run: () => void) {
  const previous = { ...process.env };
  resetStorageProviderCache();
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    run();
  } finally {
    for (const key of Object.keys(process.env)) {
      if (!(key in previous)) delete process.env[key];
    }
    Object.assign(process.env, previous);
    resetStorageProviderCache();
  }
}

test("only STORAGE_PROVIDER configured", () => {
  withEnv({ STORAGE_PROVIDER: " r2 ", STORAGE_DRIVER: undefined }, () => {
    assert.deepEqual(resolveStorageConfig(), { driver: "r2", source: "STORAGE_PROVIDER" });
    assert.equal(resolveStorageProviderName(), "r2");
  });
});

test("only STORAGE_DRIVER configured (legacy alias)", () => {
  withEnv({ STORAGE_PROVIDER: undefined, STORAGE_DRIVER: "R2" }, () => {
    assert.deepEqual(resolveStorageConfig(), { driver: "r2", source: "STORAGE_DRIVER" });
  });
});

test("both configured with matching values", () => {
  withEnv({ STORAGE_PROVIDER: "local", STORAGE_DRIVER: "LOCAL" }, () => {
    assert.deepEqual(resolveStorageConfig(), { driver: "local", source: "STORAGE_PROVIDER" });
  });
});

test("both configured with conflicting values", () => {
  withEnv({ STORAGE_PROVIDER: "r2", STORAGE_DRIVER: "local" }, () => {
    assert.throws(() => resolveStorageProviderName(), (error: unknown) => {
      assert.ok(error instanceof CmsError);
      assert.match(error.message, /conflict/i);
      return true;
    });
  });
});

test("missing R2 credentials in production", () => {
  withEnv(
    {
      NODE_ENV: "production",
      STORAGE_PROVIDER: "r2",
      STORAGE_DRIVER: undefined,
      R2_ACCOUNT_ID: undefined,
      R2_ACCESS_KEY_ID: undefined,
      R2_SECRET_ACCESS_KEY: undefined,
      R2_BUCKET_NAME: undefined,
      R2_PUBLIC_URL: undefined,
    },
    () => {
      assert.throws(() => assertProductionStorageConfig(), CmsError);
      assert.throws(() => assertStorageReadyForUploads(), CmsError);
      assert.throws(() => createStorageProvider("r2"), CmsError);
    },
  );
});

test("R2 upload readiness does not fall back to local", () => {
  withEnv(
    {
      STORAGE_PROVIDER: "r2",
      R2_ACCOUNT_ID: undefined,
      R2_ACCESS_KEY_ID: "key",
      R2_SECRET_ACCESS_KEY: "secret",
      R2_BUCKET_NAME: "bucket",
      R2_PUBLIC_URL: "https://cdn.example.com",
    },
    () => {
      assert.throws(() => assertStorageReadyForUploads(), /R2_ACCOUNT_ID/);
      assert.throws(() => createStorageProvider(), CmsError);
      // Explicit local still works when requested for a record.
      assert.ok(createStorageProvider("local") instanceof LocalStorageProvider);
    },
  );
});

test("createStorageProvider returns R2 when fully configured", () => {
  withEnv(
    {
      STORAGE_PROVIDER: "r2",
      R2_ACCOUNT_ID: "acc",
      R2_ACCESS_KEY_ID: "key",
      R2_SECRET_ACCESS_KEY: "secret",
      R2_BUCKET_NAME: "bucket",
      R2_PUBLIC_URL: "https://cdn.example.com",
    },
    () => {
      assert.ok(createStorageProvider() instanceof R2StorageProvider);
      assert.equal(assertStorageReadyForUploads(), "r2");
    },
  );
});

test("unsupported provider values are rejected", () => {
  withEnv({ STORAGE_PROVIDER: "s3" }, () => {
    assert.throws(() => resolveStorageProviderName(), /Unsupported storage provider/);
  });
});

test("default is local when neither variable is set", () => {
  withEnv({ STORAGE_PROVIDER: undefined, STORAGE_DRIVER: undefined }, () => {
    assert.deepEqual(resolveStorageConfig(), { driver: "local", source: "default" });
    assert.ok(createStorageProvider() instanceof LocalStorageProvider);
  });
});
