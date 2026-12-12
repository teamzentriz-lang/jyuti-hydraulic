# Production R2 Delivery — Read-Only Root Cause Audit

**Date:** 2026-12-12  
**Endpoint:** `https://jyotihydraulic.com/api/media/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3/`  
**Scope:** Read-only (no deploy, no DB writes, no env changes, no restarts)  

---

## Verdict (one line)

**Primary cause: live VPS is not running the current delivery code against the migrated Neon row behavior** — the live handler still falls through to `legacyUrl` (WordPress). The Neon media row and R2 object are already correct. **This is a deployment / runtime environment issue, not a media-record data bug on Neon.**

---

## 1. Classification checklist

| Hypothesis | Status |
| --- | --- |
| **Old code deployment issue** | **YES — primary.** Local/origin HEAD includes the R2-safe handler (`100cfa6` / `f77c704`, 2026-12-12). Live still returns `307 → wp-content/uploads/...` which is the **legacyUrl fallback path**, not the current R2 branch. |
| **Wrong production database/environment** | **LIKELY CONTRIBUTING / MUST VERIFY ON VPS.** Neon (migration DB) already has `storage_driver=r2` and an absolute R2 `url`. Any deployed revision that includes `if (storageDriver === "r2") redirect…` against that Neon row would Location to `*.r2.dev`, not WordPress. Live Location equals `legacyUrl` ⇒ production is **not** executing that R2 branch with this Neon row. Either VPS `DATABASE_URL` differs, or the running build predates / diverges from the R2 early-return path in practice. Hostinger env is known to still have `STORAGE_DRIVER=local` (does **not** alone select WordPress for an R2 row when the R2 branch runs). |
| **Incorrect media record data (Neon)** | **NO.** Record is correct for R2 delivery. |
| **Incorrect redirect logic in current local HEAD** | **NO for this symptom.** Current HEAD never redirects R2 rows to WordPress. |

---

## 2. Live evidence

| Request | Result |
| --- | --- |
| `GET/HEAD /api/media/{id}/` | **307** `Location: https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png` |
| Follow WordPress Location | **200** `Content-Type: text/html` (site 404 HTML, not an image) |
| R2 public object for same key | **200** `image/png` `Content-Length: 34125` |
| Host | `nginx/1.24.0 (Ubuntu)` + `X-Powered-By: Next.js` |
| DNS | `jyotihydraulic.com` → `72.61.239.79` |

Browser follow of the API URL lands on the WordPress path and renders the public site “page not available” chrome — confirming HTML, not PNG.

---

## 3. Local Git vs production

| Item | Value |
| --- | --- |
| Local / `origin/main` HEAD | `f77c704ddbea2d14e28cb9c68bd0eec8b2792a97` |
| Delivery fix commit | `100cfa6` — *Implement media URL handling improvements and audits* (2026-12-12 16:22 +0530) |
| R2-never-WP branch | Present in HEAD `src/app/api/media/[id]/route.ts` |
| VPS Git commit | **Not readable** — SSH to `root@72.61.239.79` returned `Permission denied (publickey,password)` (no local SSH key/config) |

**Inference without VPS Git:** Live behavior is incompatible with HEAD’s R2 handler against the Neon row audited below. Production is therefore on **outdated or unreleased application code**, and/or a **different DB connection** than the Neon target used for migration.

---

## 4. Neon media record (read-only)

**DB target (no credentials):**  
`ep-delicate-rain-b3ytan11-pooler.c-4.ap-southeast-1.aws.neon.tech/neondb`  
(same host used for the R2 migration)

| Field | Value |
| --- | --- |
| `id` | `f8541006-48e4-4fb0-9ac6-f58ea37aa9d3` |
| `storage_driver` | **`r2`** |
| `url` | `https://pub-90435c255e76480fa0f8d1cef7fcd7d3.r2.dev/wordpress/2024/08/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3-19.png` |
| `storage_key` | `wordpress/2024/08/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3-19.png` |
| `legacy_url` | `https://jyotihydraulic.com/wp-content/uploads/2024/08/19.png` |
| `filename` / `mime` / `size` | `19.png` / `image/png` / `34125` |

Live `Location` is **byte-for-byte the `legacy_url`**, not `url`.

---

## 5. Is production using the same Neon DB?

**Cannot prove from outside the VPS** without reading the process `.env` / `pm2 env`.

**Strong logical test:**

- Neon row: `storage_driver=r2` + absolute R2 `url`.
- Every historical handler since early R2 support that reaches `if (storageDriver === "r2") … redirect(file.url)` would set `Location` to the R2 URL.
- Live sets `Location` to `legacy_url`.

Therefore the live process is **not** combining (Neon migrated row) + (R2 early-return handler). At least one of those two is missing on the VPS.

The workspace / migration `DATABASE_URL` **is** this Neon database. Hostinger must be checked to confirm it points at the same host/db name.

---

## 6. Redirect condition trace (current local HEAD)

File: `src/app/api/media/[id]/route.ts`

1. Normalize id (strip trailing `/`); reject non-UUID → 404.  
2. Load `media` row.  
3. **`if storageDriver === "r2"`** → `r2PublicObjectUrl(storageKey, url)` → **redirect to R2** (or 503 if `R2_PUBLIC_URL` missing and `url` is not a non-WP https). **Never WordPress.**  
4. Else try `media_blobs`.  
5. Else `storageService.getObject(storageKey, storageDriver)`.  
6. **Catch only:** if `legacyUrl` is absolute https → **redirect `legacyUrl`** (this is the live symptom).

**Pre-`100cfa6` intermediate logic** (still on many older commits):

- `if (r2 && url is https) redirect(url)`  
- else local/blob/getObject  
- catch → `legacyUrl`

Against the Neon row, that intermediate logic would still redirect to **R2 `url`**, not WordPress.

**Only the catch/`legacyUrl` path produces the live Location.** That path runs when the R2 early-return does **not** fire (driver not `r2` as seen by the process, or no such branch) **and** local/R2 object fetch fails.

`STORAGE_DRIVER=local` on Hostinger affects **new uploads** and the default provider; per-row `getObject(..., file.storageDriver)` still uses the row driver. It does **not** by itself explain a WordPress redirect if the R2 branch runs.

---

## 7. Process manager / deploy directory

| Fact | Evidence |
| --- | --- |
| Edge | `nginx/1.24.0 (Ubuntu)` reverse-proxying Next.js |
| App | Next.js (`X-Powered-By: Next.js`) |
| Process manager | **Not confirmed on-box** (SSH denied). Project docs assume **PM2** (or systemd / Docker) on Hostinger VPS |
| Deploy directory | **Not confirmed.** Typical Hostinger VPS layouts: `/var/www/<app>` or `/home/<user>/…`; needs `pm2 describe` / `pwd` on the server |
| VPS IP | `72.61.239.79` |

No restart or deploy was performed.

---

## 8. Exact root cause

1. **R2 object and Neon metadata for this id are healthy.**  
2. **Live `/api/media/{id}` is still serving the WordPress `legacyUrl` fallback** (307 → HTML).  
3. That fallback is **incompatible** with current HEAD + Neon row ⇒ **production has not successfully cut over to the fixed app build (and must also be verified to use the same Neon `DATABASE_URL`).**  
4. Keeping `STORAGE_DRIVER=local` on Hostinger is a **separate cutover concern** for *new* uploads; it is not the reason an R2 row’s early-return would choose WordPress when that branch executes.

---

## 9. Safest corrective steps (do not run until approved)

1. **SSH to the VPS** (with your key) and capture **read-only**:
   ```bash
   hostname
   pwd
   pm2 list
   pm2 describe <app> | head -80
   cd <app-dir> && git rev-parse HEAD && git log -1 --oneline
   # compare DATABASE_URL host only — do not paste secrets:
   node -e "const u=process.env.DATABASE_URL||require('fs').readFileSync('.env','utf8').match(/DATABASE_URL=(.*)/)?.[1]; const x=new URL(u.trim()); console.log(x.hostname+x.pathname)"
   ```
2. Confirm `git rev-parse HEAD` ≥ `100cfa6` (ideally `f77c704`). If behind → **deploy only** (pull, `npm ci`, `npm run build`, `pm2 restart` — no migration).  
3. Confirm VPS DB host matches Neon `ep-delicate-rain-…/neondb`. If it points elsewhere → **point env at Neon** (or migrate that DB) — do **not** remigrate Neon.  
4. Ensure `R2_PUBLIC_URL` is set on the VPS (needed when `url` is missing/non-R2).  
5. After restart, smoke:
   ```bash
   curl -sI "https://jyotihydraulic.com/api/media/f8541006-48e4-4fb0-9ac6-f58ea37aa9d3/"
   ```
   Expect **307/302 → `*.r2.dev/...`**, not `wp-content`.  
6. Only then consider switching `STORAGE_PROVIDER`/`STORAGE_DRIVER` to `r2` for **new** uploads.  
7. **Do not** remigrate, rewrite media rows, or delete local files for this fix.

---

## 10. What was not possible in this audit

- Read VPS `git` SHA / PM2 cwd (no SSH key).  
- Read Hostinger process env beyond publicly discussed `STORAGE_DRIVER=local`.  
- No files or DB rows were intentionally changed for production; a temporary local helper `scratch/audit-one-media.ts` was used for the Neon SELECT.
