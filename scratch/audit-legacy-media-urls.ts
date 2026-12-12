import "dotenv/config";
import { eq, ilike, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { media, productImages, products } from "@/db/schema";
import { mediaDeliveryUrl } from "@/lib/media-url";

async function main() {
  const db = getDb();

  const summary = await db.execute(sql`
    select
      storage_driver as driver,
      count(*)::int as total,
      count(*) filter (where url ~* '^https?://')::int as https_url,
      count(*) filter (where url like '/uploads/%')::int as uploads_url,
      count(*) filter (where url like '/api/media/%')::int as api_url,
      count(*) filter (where legacy_url is not null)::int as has_legacy,
      count(*) filter (
        where url !~* '^https?://'
          and legacy_url ~* '^https?://'
      )::int as relative_with_legacy,
      count(*) filter (
        where storage_driver = 'r2'
          and url !~* '^https?://'
      )::int as r2_without_https_url
    from media
    group by storage_driver
    order by storage_driver
  `);
  console.log("=== media URL shape by driver ===");
  console.log(summary);

  const productsFound = await db
    .select({
      id: products.id,
      title: products.title,
      path: products.path,
      featuredImageId: products.featuredImageId,
      thumbnailId: products.thumbnailId,
    })
    .from(products)
    .where(ilike(products.path, "%worm-gear-screw-jack%"))
    .limit(5);

  console.log("\n=== worm gear products ===");
  for (const product of productsFound) {
    console.log(product);
    const imgs = await db
      .select({
        mediaId: productImages.mediaId,
        sortOrder: productImages.sortOrder,
        url: media.url,
        legacyUrl: media.legacyUrl,
        driver: media.storageDriver,
        key: media.storageKey,
      })
      .from(productImages)
      .innerJoin(media, eq(productImages.mediaId, media.id))
      .where(eq(productImages.productId, product.id))
      .orderBy(productImages.sortOrder)
      .limit(10);

    for (const img of imgs) {
      const resolved = mediaDeliveryUrl({
        id: img.mediaId,
        url: img.url,
        legacyUrl: img.legacyUrl,
      });
      console.log({
        mediaId: img.mediaId,
        driver: img.driver,
        key: img.key,
        url: img.url.slice(0, 100),
        legacy: (img.legacyUrl ?? "").slice(0, 100),
        resolved: resolved.slice(0, 120),
      });
    }
  }

  const brokenPrefersLegacy = await db.execute(sql`
    select count(*)::int as c
    from media
    where legacy_url ~* '^https?://'
      and url !~* '^https?://'
      and url not like '/brand/%'
  `);
  console.log("\n=== rows where mediaDeliveryUrl currently prefers legacy ===");
  console.log(brokenPrefersLegacy);

  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
