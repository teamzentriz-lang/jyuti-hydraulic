import "dotenv/config";
import { sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";

async function main() {
  const db = getDb();
  const rows = await db.execute(sql`
    select
      count(*) filter (where url ilike '%wp-content/uploads%')::int as url_is_wp,
      count(*) filter (where url ilike '%r2.dev%')::int as url_is_r2,
      count(*) filter (where legacy_url ilike '%wp-content/uploads%')::int as legacy_is_wp
    from media
  `);
  console.log(rows);
  await closeDb();
}

main().catch(async (e) => {
  console.error(e);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
