# Cloudflare R2 Migration — Final Verification Report

**Project:** Jyoti Hydraulic Next.js CMS  
**Bucket:** `jyutihydraulic`  
**Date:** 2026-12-12  
**Scope:** Local `public/uploads` + Postgres `media` rows → Cloudflare R2  

---

## 1. Implementation summary

### Reused (not rewritten)

- `src/lib/storage/r2-provider.ts` (hardened)
- `src/lib/storage/factory.ts` / `service.ts` / `local-provider.ts`
- `POST /api/admin/media/`
- `GET /api/media/[id]`
- `npm run storage:migrate-to-r2`

### Changed / added

| Path | Change |
| --- | --- |
| `src/lib/storage/r2-provider.ts` | `head()` metadata, `ContentLength` on put, `maxAttempts: 3` |
| `src/lib/storage/migrate-helpers.ts` | **New** — CLI parsing, inventory walk, alternate path resolve, reports |
| `scripts/migrate-storage-to-r2.ts` | Idempotent migrate, dry-run, inventory, verify, conflict detection, reports |
| `scripts/storage-status.ts` | **New** — DB driver counts |
| `src/lib/cms/queries.ts` | Product/catalogue URLs via `mediaDeliveryUrl` |
| `src/lib/cms/published-content.ts` | Category product thumbs via `mediaDeliveryUrl` |
| `src/lib/media-url.ts` | Clarified delivery contract |
| `src/app/api/admin/media/route.ts` | `prefer-const` lint fix |
| `docs/storage.md` | Hostinger cutover + migrate CLI docs |
| `package.json` | `storage:inventory`, `storage:verify-r2`, `storage:status` |
| `tests/storage/migrate-helpers.test.ts` | **New** unit tests |

### Not modified (by design)

- Production Hostinger process manager / secrets files beyond local migration against configured `.env`
- Local files under `public/uploads` (retained)
- Media FK relationships

---

## 2. Migration inventory

| Metric | Result |
| --- | ---: |
| Disk media files under `public/uploads` | 781 |
| Eligible local DB rows at start | 789 |
| Successfully uploaded + verified | **781** |
| Failed uploads | **0** |
| Missing source files (unmigrated) | **8** |
| Conflicts (size mismatch) | **0** |
| Duplicate objects created on rerun | **0** (idempotent) |
| Estimated migrated bytes | **145.12 MB** |
| Orphan disk path (DB key differed; recovered via basename) | 1 catalogue PDF |
| Excluded | `.gitkeep` |

### Still `storage_driver = local` (bytes missing on disk)

These rows were **not** updated to R2 because no local file (or alternate) exists:

1. `database/.../jyoti_hydraulic_homepage_banner_no_logo_1920x650.jpg.jpeg`
2. `database/.../jyoti_hydraulic_power_pack_banner_1920x650.jpg.jpeg`
3. `database/.../jyoti_worm_gear_screw_jack_banner_1920x650.jpg.jpeg`
4. `database/.../jyoti_baling_press_machine_banner_1920x650.jpg.jpeg`
5. `database/.../jyoti_hydraulic_jacks_banner_1920x650.jpg.jpeg`
6. `database/.../logo.svg`
7. `library/2026/10/...-WhatsApp-Image-2026-10-08-at-3.05.20-PM.jpeg`
8. `database/.../WhatsApp-Image-2026-10-08-at-3.05.20-PM.jpeg`

**Action:** recover originals (backup / other server) into the expected `storageKey` paths, then re-run `npm run storage:migrate-to-r2`.

---

## 3. Database verification

| Check | Result |
| --- | --- |
| `storage_driver = r2` | **781** |
| `storage_driver = local` | **8** (missing bytes only) |
| R2 HEAD verify (`npm run storage:verify-r2`) | **781 OK / 0 failed** |
| Media IDs / FKs | Unchanged |
| Local files deleted? | **No** |

Post-migrate dry-run: only the 8 missing locals remain eligible; 0 would-upload.

---

## 4. Test results

| Test | Status |
| --- | --- |
| Unit tests (`npm test`) | **Pass (50)** |
| R2 provider (mocked + live HEAD/PUT via migrate) | **Pass** |
| Migration dry run | **Pass** |
| Live migration | **Pass (781)** |
| Duplicate / idempotent handling | **Pass** |
| Migration verify | **Pass (781)** |
| TypeScript (`tsc --noEmit`) | **Pass** |
| Lint | **Pass (0 errors; pre-existing warnings)** |
| Production build (`npm run build`) | **Pass** |
| Website regression (manual browser) | **Pending on VPS after `STORAGE_PROVIDER=r2`** |

---

## 5. Production deployment instructions (Hostinger VPS)

1. **Backup Postgres**
   ```bash
   pg_dump "$DATABASE_URL" > backup-before-r2-$(date +%Y%m%d).sql
   ```
2. Ensure this machine has the same `public/uploads` bytes (or migrate was already run against the shared DB from a machine that had the files).
3. Confirm R2 env vars (server-side only):
   ```env
   R2_ACCOUNT_ID=...
   R2_ACCESS_KEY_ID=...
   R2_SECRET_ACCESS_KEY=...
   R2_BUCKET_NAME=jyutihydraulic   # or R2_BUCKET
   R2_PUBLIC_URL=https://...
   ```
4. If media rows are not yet `r2` on this DB, run:
   ```bash
   npm run storage:migrate-to-r2 -- --dry-run
   npm run storage:migrate-to-r2 -- --concurrency=3
   npm run storage:verify-r2
   npm run storage:status
   ```
5. **Only after verify**, enable new uploads to R2:
   ```env
   STORAGE_PROVIDER=r2
   ```
   (`STORAGE_DRIVER` is a legacy alias; prefer `STORAGE_PROVIDER`.)
6. Restart the app (detect supervisor first):
   ```bash
   pm2 list && pm2 restart <app> && pm2 logs <app> --lines 100
   # or: systemctl restart <service>
   # or: docker compose up -d && docker compose logs -f --tail=100
   ```
7. Smoke-test homepage, product cards, gallery, catalogue PDF, admin upload.

**Note:** This workspace `.env` was **not** flipped to `STORAGE_PROVIDER=r2` automatically. Do that deliberately on the VPS after smoke checks.

---

## 6. Rollback plan

1. Set `STORAGE_PROVIDER=local` (or `STORAGE_DRIVER=local`) and restart.
2. Restore DB dump only if you must revert `storage_driver` / `url` columns.
3. Keep `public/uploads` intact (still present).
4. Do not delete R2 objects unless reclaiming space after a successful long soak.

---

## 7. Delivery path fixes

Product listing / category / homepage thumbs and catalogue PDF links now go through `mediaDeliveryUrl()`:

- Absolute R2/CDN URLs used directly
- Relative local URLs served via `/api/media/{id}` (streams local or redirects R2)

---

## 8. Success criteria checklist

| Criterion | Status |
| --- | --- |
| Eligible files accounted for | **Yes** (781 migrated + 8 reported missing) |
| Migrated files verified in R2 | **Yes (781)** |
| DB references correct for migrated set | **Yes** |
| Local files retained | **Yes** |
| New uploads → R2 | **Ready** after env flip |
| Build / tests pass | **Yes** |
| Claim “every file migrated” | **No** — 8 missing sources remain |

Detailed machine-readable output: `reports/r2-migration-latest.json`
