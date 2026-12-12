# Media storage

The CMS stores file bytes outside PostgreSQL. The database keeps metadata and a provider-independent `storageKey`.

## Architecture

```text
CMS / Media API
      ↓
StorageService
      ↓
 LocalStorageProvider  |  R2StorageProvider
      ↓                        ↓
public/uploads/          Cloudflare R2
```

WordPress migration and admin uploads should call `storageService.upload()` or `saveUpload()` — not write to the filesystem directly.

Public pages should resolve browser URLs through `mediaDeliveryUrl()` / `GET /api/media/[id]`:

- **local** rows → API streams bytes from disk
- **r2** rows → API **302** redirects to `R2_PUBLIC_URL/...`

## Provider resolution

Centralized in `src/lib/storage/config.ts`:

1. Prefer `STORAGE_PROVIDER`
2. Else use legacy `STORAGE_DRIVER`
3. Else default to `local`

If both are set to different values, resolution **throws** (no silent pick). Values are trimmed and lowercased. Only `local` and `r2` are allowed.

When the resolved provider is `r2`, all of `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` (or `R2_BUCKET`), and `R2_PUBLIC_URL` are required. Production startup (`instrumentation.ts`) and `POST /api/admin/media` validate this and **never** fall back to local storage.

Per-row `media.storage_driver` still controls delivery for existing files (independent of the global env).

## Development (local)

```env
STORAGE_PROVIDER=local
LOCAL_STORAGE_PATH=public/uploads
LOCAL_STORAGE_URL=/uploads
```

Files are written to `{project}/public/uploads/{storageKey}` and served as `{LOCAL_STORAGE_URL}/{storageKey}` (default `/uploads/...`).

Legacy uploads under `./storage/` (older keys such as `media/YYYY/MM/...`) are still read and deleted when needed. New uploads use `public/uploads/`.

`STORAGE_DRIVER=local` is still accepted as an alias for `STORAGE_PROVIDER` when `STORAGE_PROVIDER` is unset, or when both match.

## Production (Cloudflare R2)

```env
STORAGE_PROVIDER=r2
STORAGE_DRIVER=r2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=jyutihydraulic
R2_PUBLIC_URL=https://your-public-or-custom-domain
```

Keep `STORAGE_PROVIDER` and `STORAGE_DRIVER` equal if both are present. `R2_BUCKET` is supported as an alias for `R2_BUCKET_NAME`.

The S3 API endpoint is derived automatically:

`https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com`

Do **not** put R2 secrets in `NEXT_PUBLIC_*` variables. Credentials are server-side only.

When `STORAGE_PROVIDER=local`, the app does **not** initialize the R2 client for normal requests (the migrate script still constructs R2 explicitly).

## Storage keys

Examples:

```text
wordpress/2024/06/{uuid}-pump.jpg
library/2026/03/{id}-photo.webp
wordpress/catalogue/{uuid}-e-catalogue-jyoti-hydraulic-new.pdf
```

Pass an optional `prefix` (or `folder`) field when uploading via `POST /api/admin/media/` to control the key prefix. Admin uploads without a prefix default to `library/{year}/{month}/`.

## Inventory and migrate local files to R2

This is separate from WordPress → CMS content import. Local files are **never deleted** by these commands.

### Inventory / dry run (safe)

```bash
npm run storage:inventory
npm run storage:migrate-to-r2 -- --dry-run
npm run storage:migrate-to-r2 -- --dry-run --limit=10
```

Dry run / inventory:

- Scans `public/uploads` (and reports orphans / excluded files)
- Loads `media` rows with `storage_driver = local`
- HEADs R2 for conflicts / already-uploaded objects
- Writes `reports/r2-migration-latest.json` and `.md`
- Makes **zero** DB changes and **zero** uploads when `--dry-run` or `--inventory` is set

### Live migration

```bash
# optional DB backup first (Hostinger / Postgres)
pg_dump "$DATABASE_URL" > backup-before-r2-$(date +%Y%m%d).sql

npm run storage:migrate-to-r2 -- --batch=25 --concurrency=2
npm run storage:migrate-to-r2 -- --limit=10   # small pilot batch
```

Behavior:

1. Loads `media` rows with `storage_driver = local`
2. Skips placeholders
3. If R2 object exists with the **same size** → updates DB only (idempotent)
4. If R2 object exists with a **different size** → records a **conflict** (does not overwrite)
5. Otherwise uploads with the **same** `storageKey`, HEADs to verify size, then updates `storage_driver` + `url`
6. Continues after individual failures; writes a detailed report under `reports/`

### Verify R2 rows

```bash
npm run storage:verify-r2
npm run storage:migrate-to-r2 -- --verify --limit=50
```

## Hostinger VPS cutover

1. SSH to the VPS and go to the app directory.
2. Ensure `.env` (or process env) contains R2 variables. Keep `STORAGE_PROVIDER=local` (or `STORAGE_DRIVER=local`) until migration is verified.
3. Confirm `public/uploads` is present on this machine (bytes to upload).
4. Take a Postgres backup.
5. Run dry run, then live migration on the VPS (or from a machine that can reach both the DB and the upload files).
6. Spot-check: open `/api/media/{id}` for a few known IDs; confirm 302 to `R2_PUBLIC_URL` after rows are `r2`.
7. Only then set:

```env
STORAGE_PROVIDER=r2
```

8. Restart the Node process (detect how the app is supervised):

```bash
# PM2 (common)
pm2 list
pm2 restart <app-name>
pm2 logs <app-name> --lines 100

# systemd
sudo systemctl restart <service-name>
sudo journalctl -u <service-name> -n 100 --no-pager

# Docker Compose
docker compose ps
docker compose up -d --build
docker compose logs -f --tail=100
```

9. Test homepage, product cards, gallery, catalogue PDF, and admin media upload.
10. Keep local `public/uploads` until you are satisfied; delete later only as a deliberate ops step.

### Rollback

1. Set `STORAGE_PROVIDER=local` (or `STORAGE_DRIVER=local`) and restart the app.
2. Restore DB from the pre-migration dump **only if** you need `storage_driver` / `url` reverted.
3. Do **not** delete R2 objects during rollback unless you intentionally want to reclaim space.
4. Local files remain the source of truth until you remove them manually.

## Tests

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```
