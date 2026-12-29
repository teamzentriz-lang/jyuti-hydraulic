import { sql } from "drizzle-orm";
import type { AppDatabase } from "./index";

const key = "verified-product-ratings-2026-12-29";
// Limit the repair to the catalogue present at the time of the CMS screenshot.
const cutoff = "2026-12-28T17:55:59+05:30";
const eligible = sql`created_at <= ${cutoff}::timestamptz`;
const missing = sql`rating_count is null and (rating is null or rating = 5)`;

export async function ratingAudit(db: AppDatabase) {
  const [stats] = await db.execute(sql`select count(*)::int as total,
    count(*) filter (where rating = 5 and rating_count = 5)::int as confirmed,
    count(*) filter (where ${missing})::int as pending
    from products`);
  return { total: Number(stats.total), confirmed: Number(stats.confirmed), pending: Number(stats.pending) };
}

// Explicit admin action across all pages. Lock and back up only missing entries.
export async function fillMissingRatings(db: AppDatabase, actorId: string) {
  return db.transaction(async tx => {
    await tx.execute(sql`set local lock_timeout = '5s'`);
    await tx.execute(sql`select pg_advisory_xact_lock(20261229, 128)`);
    const rows = await tx.execute(sql`select id, rating, rating_count, updated_at
      from products where ${missing} order by id for update`);
    if (!rows.length) return 0;
    await tx.execute(sql`create table if not exists cms_import_history (
      name text primary key, applied_at timestamptz default now(), snapshot jsonb not null
    )`);
    const batch = `cms-ratings-${actorId}-${crypto.randomUUID()}`;
    await tx.execute(sql`insert into cms_import_history(name, snapshot)
      values (${batch}, ${JSON.stringify(rows)}::jsonb)`);
    const updated = await tx.execute(sql`update products set rating = 5, rating_count = 5, updated_at = now()
      where id in (select (item->>'id')::uuid from cms_import_history,
        jsonb_array_elements(snapshot) item where name = ${batch})
      and ${missing} returning id`);
    if (updated.length !== rows.length) throw new Error("Rating update incomplete");
    return updated.length;
  });
}

// The verified batch covers the existing catalogue only. Never set defaults
// for future products or reapply this after an editor changes a rating.
export async function applyVerifiedRatings(db: AppDatabase) {
  return db.transaction(async tx => {
    await tx.execute(sql`set local lock_timeout = '5s'`);
    await tx.execute(sql`set local statement_timeout = '15s'`);
    await tx.execute(sql`select pg_advisory_xact_lock(20261229, 128)`);
    await tx.execute(sql`create table if not exists cms_import_history (
      name text primary key, applied_at timestamptz default now(), snapshot jsonb not null
    )`);
    const done = await tx.execute(sql`select 1 from cms_import_history where name = ${key}`);
    if (done.length) return "Already applied";
    const target = await tx.execute(sql`select id from products where (id,path) in (
      ('0cb8a62d-8b7e-4714-b18c-9a21bfc7f51f'::uuid,'products/worm-gear-screw-jack/electric-actuators'),
      ('5aadedfd-8d41-45d1-8f13-42e8d605fe98'::uuid,'products/hydraulic-cylinders/double-acting-hydraulic-cylinders'),
      ('4ce79dac-53f7-4f83-97ed-2d9481e22d1c'::uuid,'products/3-hp-hydraulic-power-pack-price')
    ) and ${eligible}`);
    if (target.length !== 3) return "Skipped: live catalogue not matched";
    const rows = await tx.execute(sql`select id, rating, rating_count, updated_at
      from products where ${eligible}
      order by id for update`);
    if (rows.length < 126 || rows.length > 128) return `Skipped: found ${rows.length} products in the original catalogue`;
    await tx.execute(sql`insert into cms_import_history(name, snapshot)
      values (${key}, ${JSON.stringify(rows)}::jsonb)`);
    const updated = await tx.execute(sql`update products set rating = 5, rating_count = 5, updated_at = now()
      where id in (select (item->>'id')::uuid from cms_import_history,
        jsonb_array_elements(snapshot) item where name = ${key})
      and ${missing}
      returning id`);
    return `Updated ${updated.length} of ${rows.length} products`;
  });
}
