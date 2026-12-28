import { getTableColumns, sql } from "drizzle-orm";
import type { AppDatabase } from "./index";
import { products } from "./schema";

// A pre-migration record has no rating_count key. PostgreSQL returns null
// instead of throwing undefined_column while the new release starts.
export const publicProductColumns = {
  ...getTableColumns(products),
  ratingCount: sql<number | null>`(to_jsonb(${products}.*) ->> 'rating_count')::integer`.as("rating_count"),
};

export async function ensureProductDetails(db: AppDatabase) {
  await db.transaction(async tx => {
    await tx.execute(sql`set local lock_timeout = '5s'`);
    await tx.execute(sql`set local statement_timeout = '20s'`);
    await tx.execute(sql`select pg_advisory_xact_lock(20261228, 1)`);
    const columns = await tx.execute(sql`
      select attname, atttypid = 'integer'::regtype as is_integer
      from pg_attribute where attrelid = 'products'::regclass
      and attname in ('rating', 'rating_count', 'shipping_area') and not attisdropped
    `);
    const rating = columns.find(column => column.attname === "rating");
    if (columns.length < 3) {
      await tx.execute(sql`alter table products
        add column if not exists rating double precision,
        add column if not exists rating_count integer,
        add column if not exists shipping_area text`);
    }
    if (rating?.is_integer) {
      await tx.execute(sql`alter table products alter column rating type double precision`);
    }
  });
}
