import "dotenv/config";
import { sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { media } from "@/db/schema";

async function main() {
  const db = getDb();
  const rows = await db
    .select({
      storageDriver: media.storageDriver,
      count: sql<number>`count(*)::int`,
    })
    .from(media)
    .groupBy(media.storageDriver);

  console.log("media by storage_driver:");
  for (const row of rows) {
    console.log(`  ${row.storageDriver}: ${row.count}`);
  }

  const local = await db
    .select({ id: media.id, storageKey: media.storageKey, url: media.url })
    .from(media)
    .where(sql`${media.storageDriver} = 'local'`);

  if (local.length) {
    console.log("\nstill local:");
    for (const row of local) {
      console.log(`  ${row.id}\t${row.storageKey}`);
    }
  } else {
    console.log("\nNo local media rows remaining.");
  }

  await closeDb();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
