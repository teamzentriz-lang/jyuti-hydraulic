import { sql } from "drizzle-orm";
import type { AppDatabase } from "./index";

// The verified batch covers the existing catalogue only. Never set defaults
// for future products or reapply this after an editor changes a rating.
export async function applyVerifiedRatings(db: AppDatabase) {
  const key = "verified-product-ratings-2026-12-29";
  return db.transaction(async tx => {
    await tx.execute(sql`set local lock_timeout = '5s'`);
    await tx.execute(sql`set local statement_timeout = '15s'`);
    await tx.execute(sql`select pg_advisory_xact_lock(20261229, 128)`);
    await tx.execute(sql`create table if not exists cms_import_history (
      name text primary key, applied_at timestamptz default now(), snapshot jsonb not null
    )`);
    const done = await tx.execute(sql`select 1 from cms_import_history where name = ${key}`);
    if (done.length) return "Already applied";
    const target = await tx.execute(sql`select 1 from products
      where id = '0cb8a62d-8b7e-4714-b18c-9a21bfc7f51f'
      and path = 'products/worm-gear-screw-jack/electric-actuators'
      and exists (select 1 from posts where path = 'single-box-paper-baling-press-machine-working-principle-benefits')`);
    if (!target.length) return "Skipped: live catalogue not matched";
    const rows = await tx.execute(sql`select id, rating, rating_count, updated_at
      from products where created_at < timestamptz '2026-12-30 00:00:00+05:30'
      order by id for update`);
    if (rows.length !== 128) return "Skipped: expected 128 products";
    await tx.execute(sql`insert into cms_import_history(name, snapshot)
      values (${key}, ${JSON.stringify(rows)}::jsonb)`);
    const updated = await tx.execute(sql`update products set rating = 5, rating_count = 5, updated_at = now()
      where id in (select (item->>'id')::uuid from cms_import_history,
        jsonb_array_elements(snapshot) item where name = ${key})
      and (rating is distinct from 5 or rating_count is distinct from 5)
      returning id`);
    return `Updated ${updated.length} of 128 products`;
  });
}
