import "dotenv/config";
import { desc, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { media } from "@/db/schema";
import { mediaDeliveryUrl } from "@/lib/media-url";

async function main() {
  const db = getDb();
  const summary = await db.execute(sql`
    select
      count(*)::int as total,
      count(*) filter (where storage_driver = 'r2')::int as r2,
      count(*) filter (where storage_driver = 'local')::int as local,
      count(*) filter (where storage_driver is null)::int as null_driver,
      count(*) filter (where url is null or btrim(url) = '')::int as missing_url,
      count(*) filter (where storage_key is null or btrim(storage_key) = '')::int as missing_key,
      count(*) filter (where mime_type like 'image/%')::int as images,
      count(*) filter (where mime_type like 'video/%')::int as videos,
      count(*) filter (where mime_type = 'application/pdf')::int as pdfs
    from media
  `);
  console.log("summary", summary);

  const dups = await db.execute(sql`
    select storage_key, count(*)::int as c
    from media
    group by storage_key
    having count(*) > 1
    limit 20
  `);
  console.log("duplicate storage keys", dups);

  const recent = await db
    .select({
      id: media.id,
      filename: media.filename,
      url: media.url,
      driver: media.storageDriver,
      mime: media.mimeType,
      createdAt: media.createdAt,
    })
    .from(media)
    .orderBy(desc(media.createdAt))
    .limit(8);

  console.log(
    "recent (page 1 of CMS list order)",
    recent.map((row) => ({
      id: row.id,
      filename: row.filename,
      driver: row.driver,
      thumb: mediaDeliveryUrl({ id: row.id, url: row.url }),
    })),
  );

  const sampleR2 = await db
    .select({
      id: media.id,
      filename: media.filename,
      url: media.url,
      driver: media.storageDriver,
    })
    .from(media)
    .where(sql`${media.storageDriver} = 'r2'`)
    .orderBy(desc(media.createdAt))
    .limit(5);

  console.log(
    "sample r2 thumbs",
    sampleR2.map((row) => ({
      filename: row.filename,
      thumb: mediaDeliveryUrl({ id: row.id, url: row.url }),
    })),
  );

  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
