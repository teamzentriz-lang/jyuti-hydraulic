# CMS Media Library Fix — R2 + Local Visibility

**Project:** Jyoti Hydraulic Next.js CMS  
**Date:** 2026-12-12  
**Scope:** Make migrated R2 media and remaining local media visible in the CMS Media Library  
**Constraint:** No remigration, no destructive production DB writes, no duplicate media rows  

---

## 1. Exact root cause

R2 records were **already in the database** and were **not filtered out by `storage_driver`**. They looked missing for three UI reasons:

1. **Sort order** — Media list and picker sorted by `createdAt DESC`. The **8 newest rows are incomplete `local` files** (missing on disk). Page 1 / picker first screen therefore showed broken placeholders, not the 781 R2 assets.
2. **Thumbnail URLs** — Many R2 rows still have WordPress paths in `url` / `legacy_url` (778 rows). Older delivery preferred WP URLs, which return HTML → broken thumbnails (“invisible” images). CMS thumbs now use `mediaDeliveryUrl` (R2 public URL or `/api/media/{id}`).
3. **Picker limit** — Admin media GET / CKEditor / MediaPicker previously loaded a small slice (effectively ~40). With broken locals first, almost no R2 files appeared until search/pagination.

There was **no** `WHERE storage_driver = 'local'` filter excluding R2.

---

## 2. Production database inventory (read-only)

**DB target inspected:** Neon Postgres host  
`ep-delicate-rain-b3ytan11-pooler.c-4.ap-southeast-1.aws.neon.tech` / `neondb`  

This is the same `DATABASE_URL` used by this workspace for the R2 migration and by the Hostinger app configuration for CMS content (counts match the migration report: **781 R2 / 8 local / 789 total**). Credentials are not printed here.

| Metric | Count |
| --- | ---: |
| Total media records | **789** |
| `storage_driver = r2` | **781** |
| `storage_driver = local` | **8** |
| Missing `storage_driver` | **0** |
| Missing `url` | **0** |
| Missing `storage_key` | **0** |
| Duplicate `storage_key` | **0** |
| Images / videos / PDFs | 783 / 5 / 1 |
| R2 rows still carrying WP URL fields | 778 (metadata only; delivery ignores WP when id/R2 URL exists) |

**Sample R2 object HEAD:** `200 OK`, `Content-Type: image/png` from `R2_PUBLIC_URL`.

### Relationship integrity (no orphans)

| Relation | Rows | Joined to `media` |
| --- | ---: | ---: |
| Product images | 127 | 127 |
| Gallery items | 22 | 22 |
| Home heroes | 5 | 5 |
| Post covers | 367 | 367 |
| Site logo | 1 | 1 |
| Certificates | 8 | 8 |

No duplicate media rows were created. No FK repairs were required.

---

## 3. Why CMS was not displaying R2 records

| Layer | Behavior before | After |
| --- | --- | --- |
| `listRecords("media")` | No driver filter; `createdAt DESC` → 8 broken locals on page 1 | R2-first order, then `createdAt DESC`; search includes `originalName` |
| `GET /api/admin/media` | Low default limit; locals first | Default limit 100 (max 200); R2-first; search filename/alt/originalName; returns `storageDriver` |
| Media list thumbs | Broken when WP preferred | `MediaListThumb` uses `mediaDeliveryUrl` + `onError` → “N/A” |
| Media picker / CKEditor | Small fetch window | `limit=120`; copy notes R2 + local |
| Site chrome media map | Could drop rows when `exists()` failed | R2 rows always included when metadata exists |

---

## 4. Files changed

| Path | Change |
| --- | --- |
| `src/app/api/admin/media/route.ts` | Higher limit, originalName search, `storageDriver`, R2-first order |
| `src/lib/cms/queries.ts` | Media list R2-first ordering |
| `src/lib/cms/resources.ts` | Media description, search columns, Storage column |
| `src/lib/cms/site.ts` | Always keep R2 media selectable for site chrome |
| `src/lib/cms/media-library.ts` | **New** pure helpers for sort/search/pagination/thumb URL |
| `src/components/admin/media-picker.tsx` | `limit=120`, clearer empty/result copy |
| `src/components/admin/media-list-thumb.tsx` | Client `onError` fallback (prior turn) |
| `src/components/admin/ckeditor-field.tsx` | Fetch with `limit=120` |
| `src/app/admin/(panel)/[resource]/page.tsx` | Media total copy mentions R2 + local |
| `tests/cms-media-library.test.ts` | **New** coverage for listing/thumbs/search/pagination/fallback |
| `scratch/audit-cms-media-library.ts` | Read-only prod inventory script |
| `reports/cms-media-library-fix-report.md` | This report |

Unchanged by design: migration scripts, local files under `public/uploads`, media FK rows, business upload/delete logic.

---

## 5. Database repair necessary?

**No.** Records exist and are correctly keyed. Optional later (out of scope): recover the **8** missing local files, or clear WP strings from `url`/`legacy_url` for polish — not required for CMS visibility.

---

## 6. Test and build results

| Check | Result |
| --- | --- |
| `npm test` | **108 passed** (includes new CMS media library + media-url tests) |
| `npx tsc --noEmit` | **Pass** |
| ESLint (touched files) | **Pass** |
| `npm run build` | **Pass** (Next.js 16.3.8) |
| Sample R2 public URL | **HTTP 200** image/png |

---

## 7. Deployment instructions (Hostinger VPS)

1. Deploy this commit (git pull / your usual release).
2. Ensure production env still has:
   - `DATABASE_URL` → same Neon DB audited above  
   - `R2_PUBLIC_URL` → public R2 base (required for R2 redirects when `url` is not already absolute R2)  
   - R2 credentials if new uploads should go to R2 (`STORAGE_PROVIDER=r2` or `STORAGE_DRIVER=r2`)
3. Restart the Node process (`pm2 restart …` or equivalent).
4. Open `/admin/media/` — page 1 should show R2 files with working thumbs; total **789**.
5. Open a Media picker / CKEditor image insert — R2 assets appear without searching past broken locals first.
6. Do **not** rerun `storage:migrate-to-r2` unless intentionally recovering the 8 missing locals after restoring files.

### Smoke checks after deploy

- CMS Media list: Storage column shows `r2` / `local`; thumbs load or show N/A.  
- Product gallery / gallery page / post covers still resolve (FK intact).  
- Upload a new image; it appears at the top of the R2 (or local) group per current storage driver.
