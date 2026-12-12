import "dotenv/config";
import { desc, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { media } from "@/db/schema";
import { mediaDeliveryUrl } from "@/lib/media-url";

function redactDatabaseTarget(url: string | undefined) {
  if (!url) return "(missing DATABASE_URL)";
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`;
  } catch {
    return "(unparseable DATABASE_URL)";
  }
}

async function main() {
  console.log("db_target", redactDatabaseTarget(process.env.DATABASE_URL));
  console.log("r2_public_configured", Boolean(process.env.R2_PUBLIC_URL));
  console.log("storage_provider", process.env.STORAGE_PROVIDER ?? process.env.STORAGE_DRIVER ?? "local");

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
  console.log("duplicate_storage_keys", dups);

  const wpUrlStill = await db.execute(sql`
    select count(*)::int as c
    from media
    where storage_driver = 'r2'
      and (url ilike '%/wp-content/uploads/%' or legacy_url ilike '%/wp-content/uploads/%')
  `);
  console.log("r2_rows_with_wp_url_fields", wpUrlStill);

  const recentDefaultOrder = await db
    .select({
      id: media.id,
      filename: media.filename,
      url: media.url,
      driver: media.storageDriver,
      createdAt: media.createdAt,
    })
    .from(media)
    .orderBy(desc(media.createdAt))
    .limit(8);

  console.log(
    "page1_if_createdAt_only",
    recentDefaultOrder.map((row) => ({
      filename: row.filename,
      driver: row.driver,
      thumb: mediaDeliveryUrl({ id: row.id, url: row.url }),
    })),
  );

  const recentCmsOrder = await db
    .select({
      id: media.id,
      filename: media.filename,
      url: media.url,
      driver: media.storageDriver,
      createdAt: media.createdAt,
    })
    .from(media)
    .orderBy(sql`case when ${media.storageDriver} = 'r2' then 0 else 1 end`, desc(media.createdAt))
    .limit(8);

  console.log(
    "page1_cms_r2_first",
    recentCmsOrder.map((row) => ({
      filename: row.filename,
      driver: row.driver,
      thumb: mediaDeliveryUrl({ id: row.id, url: row.url }),
    })),
  );

  const relations = await db.execute(sql`
    select
      (select count(*)::int from product_images) as product_images,
      (select count(*)::int from product_images pi join media m on m.id = pi.media_id) as product_images_with_media,
      (select count(*)::int from gallery_items) as gallery_items,
      (select count(*)::int from gallery_items gi join media m on m.id = gi.media_id) as gallery_joined,
      (select count(*)::int from home_hero_images) as heroes,
      (select count(*)::int from home_hero_images h join media m on m.id = h.media_id) as heroes_joined,
      (select count(*)::int from posts where cover_media_id is not null) as posts_with_cover,
      (select count(*)::int from posts p join media m on m.id = p.cover_media_id where p.cover_media_id is not null) as posts_cover_joined,
      (select count(*)::int from site_settings where logo_id is not null) as settings_with_logo,
      (select count(*)::int from site_settings s join media m on m.id = s.logo_id where s.logo_id is not null) as settings_logo_joined,
      (select count(*)::int from certificates) as certificates,
      (select count(*)::int from certificates c join media m on m.id = c.media_id) as certificates_joined
  `);
  console.log("relationship_integrity", relations);

  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
