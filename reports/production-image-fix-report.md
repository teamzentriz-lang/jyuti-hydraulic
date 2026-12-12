# Production Image Fix Report — Jyoti Hydraulic R2

Generated: 2026-12-12  
Live page audited: https://jyotihydraulic.com/products/worm-gear-screw-jack-manufacturers/

## 1. Exact root cause

Two compounding issues:

1. **`mediaDeliveryUrl` preferred WordPress `legacyUrl` over `/api/media/{id}`** whenever `media.url` was not an absolute non-WP URL. That put `https://jyotihydraulic.com/wp-content/uploads/...` into product gallery `<img src>` and Open Graph tags.

2. **Live `/api/media/{uuid}/` returns `307 → wp-content/uploads/...`** instead of the R2 public object. On production that WordPress path now returns **`Content-Type: text/html`** (not an image), so galleries appear broken. The same object on R2 returns **`200 image/png`**.

Verified for gallery media `f8541006-48e4-4fb0-9ac6-f58ea37aa9d3` (legacy `.../2024/08/19.png`):

| URL | Status | Type |
| --- | --- | --- |
| R2 public object | **200** | `image/png` |
| Live `/api/media/{id}/` | **307** | Location = WordPress upload URL |
| WordPress upload URL | **200** | `text/html` (broken image) |

Database (configured `DATABASE_URL` for this workspace) already has correct R2 metadata for that row (`storage_driver=r2`, `url` = `*.r2.dev/...`). **No DB mutation is required for product galleries** once the fixed delivery code is deployed.

## 2. Files modified

| File | Change |
| --- | --- |
| `src/lib/media-url.ts` | Never prefer WP legacy when a media UUID exists; ignore WP URLs in `url` |
| `src/app/api/media/[id]/route.ts` | R2 rows always redirect to R2 public URL (from `url` or `R2_PUBLIC_URL` + `storageKey`); never fall through to WP legacy for `storage_driver=r2` |
| `tests/media-url.test.ts` | New unit tests for the resolution rules |
| `reports/legacy-url-image-audit.json` | Read-only audit artifact |
| `scratch/audit-*.ts` | Temporary audit helpers (not required at runtime) |

## 3. Database changes

**None applied.**  

Optional later (needs approval): rewrite remaining rich-text `body` HTML that still embeds raw `wp-content/uploads` URLs (12 content rows). Gallery/OG path does not need this.

## 4–6. Legacy URL inventory (read-only)

| Metric | Count |
| --- | ---: |
| Media rows | 789 |
| `storage_driver=r2` | 781 |
| `storage_driver=local` (missing bytes) | 8 |
| Media with WP `legacy_url` | 778 |
| Media with R2 `url` | 781 |
| Rich-text bodies still containing `wp-content/uploads` | **12** (products+posts+pages) |
| Gallery rows needing DB repair | **0** (metadata already R2) |

## 7. R2 verification (sample)

- Worm gear gallery objects exist on `*.r2.dev` with `200 image/png`.
- Live API currently mis-redirects to WordPress (fixed in this PR; requires deploy).

## 8. Tests / build

- `tests/media-url.test.ts` — pass  
- Full `npm test` — **100 pass**  
- Deploy production build after pulling this change on the VPS

## 9. Production deployment steps (Hostinger VPS)

1. Deploy this commit to the VPS (git pull / your usual release).
2. Confirm env (secrets not logged):
   - `R2_PUBLIC_URL=https://pub-….r2.dev` (or custom CDN domain)
   - `R2_ACCOUNT_ID` / keys / `R2_BUCKET_NAME` (or `R2_BUCKET`)
   - Prefer `STORAGE_PROVIDER=r2` for **new** uploads
3. Restart the Node process (PM2 / systemd / Docker).
4. Hard-refresh the product page; confirm gallery `<img src>` is either:
   - `https://…r2.dev/wordpress/...`, or
   - `/api/media/{uuid}` that **302/307 → r2.dev** (not wp-content)
5. Spot-check homepage, certificates, catalogue PDF, admin media preview.
6. Optional: ask for approval before a rich-text body rewrite for the 12 leftover WP HTML embeds.

## Rollback

Revert the two source files above and restart. Local upload files and R2 objects are untouched.
