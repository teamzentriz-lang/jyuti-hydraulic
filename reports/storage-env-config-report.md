# Reliable R2 Storage Environment Configuration

**Project:** Jyoti Hydraulic  
**Date:** 2026-12-12  
**Scope:** Centralize `STORAGE_PROVIDER` / `STORAGE_DRIVER` resolution, harden production R2 validation, keep per-row delivery correct  

---

## 1. Root cause of previous environment behavior

| Issue | What the code did |
| --- | --- |
| Dual env vars | `resolveStorageProviderName()` used `STORAGE_PROVIDER ?? STORAGE_DRIVER ?? "local"` and **silently preferred** `STORAGE_PROVIDER` when both differed. |
| Unknown values | Non-`r2` strings (including typos) **silently became `local`**. |
| R2 misconfig | `readR2ConfigFromEnv()` already threw when creating an R2 provider, but there was **no production startup check** and uploads did not fail-fast before work began. |
| Live WP redirect | **Not caused by `STORAGE_DRIVER=local` alone.** Neon row `f8541006-…` is already `storage_driver=r2` with an R2 `url`. Live `307 → wp-content` is the **legacyUrl fallback** from an **outdated production build** (and/or a VPS DB connection that is not that Neon row). Current delivery code never uses WordPress for R2 rows. Deploy is still required. |

---

## 2. Files changed

| Path | Change |
| --- | --- |
| `src/lib/storage/config.ts` | **New** centralized resolver + R2 / production asserts |
| `src/lib/storage/factory.ts` | Uses config; R2 never falls back to local |
| `src/lib/storage/service.ts` | Upload path calls `assertStorageReadyForUploads`; cache reset helper |
| `src/lib/storage/r2-provider.ts` | `readR2ConfigFromEnv(env?)` accepts optional env |
| `src/lib/storage/index.ts` | Re-exports |
| `src/lib/media-url.ts` | `r2PublicObjectUrl`, `resolveMediaApiDelivery`, local legacy helper |
| `src/app/api/media/[id]/route.ts` | Uses shared delivery resolver (R2 never → WP) |
| `src/app/api/admin/media/route.ts` | Fail-fast `assertStorageReadyForUploads` before uploads |
| `src/instrumentation.ts` | **New** production boot validation when provider is R2 |
| `.env.example` | Documents conflict rules + required R2 keys |
| `docs/storage.md` | Resolution precedence |
| `tests/storage/factory.test.ts` | Resolution / conflict / prod / no local fallback |
| `tests/storage/delivery.test.ts` | **New** R2 vs local delivery |
| `tests/media-url.test.ts` | API delivery never picks WP for R2 |
| `reports/storage-env-config-report.md` | This report |

No media rows updated. No migration run.

---

## 3. Provider resolution precedence

1. **`STORAGE_PROVIDER`** (preferred), trimmed + lowercased  
2. Else **`STORAGE_DRIVER`** (legacy alias), trimmed + lowercased  
3. Else **`local`**

Rules:

- Supported values only: `local` | `r2`  
- Both set and **equal** → that value (source reported as `STORAGE_PROVIDER`)  
- Both set and **different** → `CmsError` + `console.error` (no silent pick)  
- Unsupported value → `CmsError`

---

## 4. Production R2 uploads cannot silently fall back to local

Confirmed by:

- `assertStorageReadyForUploads()` before `POST /api/admin/media` and inside `StorageService.upload`  
- `createStorageProvider("r2")` requires full R2 config or throws  
- `assertProductionStorageConfig()` in `instrumentation.ts` when `NODE_ENV=production` and provider is `r2`  
- Tests: missing credentials / incomplete R2 env throw; local provider is **not** substituted  

---

## 5. Existing R2 media delivery does not fall back to WordPress

`resolveMediaApiDelivery()`:

- `storage_driver=r2` → R2 public URL only (or 503 if public URL cannot be built)  
- `legacyUrl` is **never** consulted for R2 rows  
- Local missing objects may still use `legacyUrl`  

Sample Neon row (unchanged): `storage_driver=r2`, R2 `url`, WP only in `legacy_url`. After this code is **deployed**, `/api/media/f8541006-…/` must redirect to `*.r2.dev`, not WordPress.

---

## 6. Tests / checks

| Check | Result |
| --- | --- |
| `npm test` | **120 passed** |
| Storage resolution / delivery / media-url cases | Included |
| `npx tsc --noEmit` | **Pass** |
| ESLint (changed files) | **Pass** (unused-import warnings fixed) |
| `npm run build` | **Pass** |

---

## 7. Exact production environment variables required

```env
STORAGE_PROVIDER=r2
STORAGE_DRIVER=r2

R2_ACCOUNT_ID=<account>
R2_ACCESS_KEY_ID=<key>
R2_SECRET_ACCESS_KEY=<secret>
R2_BUCKET_NAME=<bucket>
R2_PUBLIC_URL=https://pub-<id>.r2.dev
```

Notes:

- `STORAGE_PROVIDER` and `STORAGE_DRIVER` must match if both are set (or drop `STORAGE_DRIVER`).  
- `R2_BUCKET` may replace `R2_BUCKET_NAME`.  
- `DATABASE_URL` must be the same Neon database used for the R2 migration.  
- Do **not** leave only one of the storage vars set to `local` while the other is `r2`.  

### Deploy (manual)

1. Pull this commit on the VPS  
2. Confirm env as above  
3. `npm ci && npm run build`  
4. Restart PM2 / process manager  
5. `curl -sI https://jyotihydraulic.com/api/media/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3/` → expect redirect to R2, not `wp-content`
