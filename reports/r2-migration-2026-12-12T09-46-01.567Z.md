# R2 migration report

Generated: 2026-12-12T09:46:01.567Z

## Options

```json
{
  "dryRun": true,
  "verify": false,
  "inventory": false,
  "resume": true,
  "batchSize": 25,
  "concurrency": 4
}
```

## Summary

| Metric | Value |
| --- | ---: |
| Local DB records | 8 |
| Processed | 8 |
| Would migrate | 0 |
| Migrated | 0 |
| Already on R2 | 0 |
| Missing local | 8 |
| Conflicts | 0 |
| Failed | 0 |
| Placeholders skipped | 0 |
| Verified OK | 0 |
| Verify failed | 0 |
| Estimated upload MB | 0.00 |
| Orphan disk files | 1 |
| Excluded disk files | 1 |

## Failures / conflicts / missing

| Status | Media ID | Storage key | Error |
| --- | --- | --- | --- |
| missing_local | 552009fa-7195-496b-9ed7-1e54646e6a30 | `database/552009fa-7195-496b-9ed7-1e54646e6a30/jyoti_hydraulic_homepage_banner_no_logo_1920x650.jpg.jpeg` | Local file not found. |
| missing_local | 7b0ad127-ca0e-4f5d-8e0c-52190419bcc1 | `database/7b0ad127-ca0e-4f5d-8e0c-52190419bcc1/jyoti_hydraulic_power_pack_banner_1920x650.jpg.jpeg` | Local file not found. |
| missing_local | 68e6b3b9-0cb8-42fb-98a1-937530958656 | `database/68e6b3b9-0cb8-42fb-98a1-937530958656/jyoti_worm_gear_screw_jack_banner_1920x650.jpg.jpeg` | Local file not found. |
| missing_local | d56da859-59b2-47ca-af93-a4ab761a3c78 | `database/d56da859-59b2-47ca-af93-a4ab761a3c78/jyoti_baling_press_machine_banner_1920x650.jpg.jpeg` | Local file not found. |
| missing_local | 2b5f289c-10d5-40db-bf59-7fbd6f8a822c | `database/2b5f289c-10d5-40db-bf59-7fbd6f8a822c/jyoti_hydraulic_jacks_banner_1920x650.jpg.jpeg` | Local file not found. |
| missing_local | d7d2b73c-59a4-40e5-99b4-ff56f84fe1c0 | `database/d7d2b73c-59a4-40e5-99b4-ff56f84fe1c0/logo.svg` | Local file not found. |
| missing_local | d0e4f74b-6425-4cf8-b77d-cb425bafcdf9 | `library/2026/10/d0e4f74b-6425-4cf8-b77d-cb425bafcdf9-WhatsApp-Image-2026-10-08-at-3.05.20-PM.jpeg` | Local file not found. |
| missing_local | 0c1f7bad-66bc-466d-bd39-9fee2f0223e0 | `database/0c1f7bad-66bc-466d-bd39-9fee2f0223e0/WhatsApp-Image-2026-10-08-at-3.05.20-PM.jpeg` | Local file not found. |

## Orphan disk files (no matching media.storage_key)

| Relative key | Size (bytes) |
| --- | ---: |
| `wordpress/catalogue/97785039-973c-4d2e-8f7b-079324801cbc-e-catalogue-jyoti-hydraulic-new.pdf` | 3187973 |

## Excluded paths

- `C:\Zentrix Office\jyoti-hydraulic\public\uploads\.gitkeep` — Git keep file
