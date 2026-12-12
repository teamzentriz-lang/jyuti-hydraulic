import "dotenv/config";
import { eq, ilike, or, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { media, productImages, products } from "@/db/schema";
import { mediaDeliveryUrl } from "@/lib/media-url";

async function main() {
  const db = getDb();
  const rows = await db
    .select({
      id: products.id,
      title: products.title,
      path: products.path,
      body: products.body,
      featuredImageId: products.featuredImageId,
      thumbnailId: products.thumbnailId,
    })
    .from(products)
    .where(
      or(
        ilike(products.path, "%worm-gear-screw-jack-manufacturers%"),
        eq(products.path, "products/worm-gear-screw-jack-manufacturers"),
        ilike(products.title, "%Worm Gear Screw Jack Manufacturers%"),
      ),
    )
    .limit(10);

  console.log("found products:", rows.length);
  for (const row of rows) {
    const body = row.body ?? "";
    const srcs = [...body.matchAll(/src=["']([^"']+)["']/gi)].map((m) => m[1]).slice(0, 8);
    console.log({
      id: row.id,
      title: row.title,
      path: row.path,
      featuredImageId: row.featuredImageId,
      thumbnailId: row.thumbnailId,
      bodyHasWp: /wp-content\/uploads/i.test(body),
      bodyHasApiMedia: /\/api\/media\//i.test(body),
      sampleSrcs: srcs,
    });

    const imgs = await db
      .select({
        mediaId: productImages.mediaId,
        url: media.url,
        legacyUrl: media.legacyUrl,
        driver: media.storageDriver,
      })
      .from(productImages)
      .innerJoin(media, eq(productImages.mediaId, media.id))
      .where(eq(productImages.productId, row.id))
      .limit(12);

    console.log(
      "gallery",
      imgs.map((img) => ({
        id: img.mediaId,
        driver: img.driver,
        resolved: mediaDeliveryUrl(img),
        legacy: img.legacyUrl,
        url: img.url,
      })),
    );
  }

  const nineteen = await db
    .select({
      id: media.id,
      url: media.url,
      legacyUrl: media.legacyUrl,
      driver: media.storageDriver,
      key: media.storageKey,
    })
    .from(media)
    .where(ilike(media.legacyUrl, "%/2024/08/19.png%"))
    .limit(5);
  console.log(
    "19.png media",
    nineteen.map((item) => ({
      ...item,
      resolved: mediaDeliveryUrl(item),
    })),
  );

  const bodyWpCount = await db.execute(sql`
    select count(*)::int as c
    from products
    where body ~* 'wp-content/uploads'
  `);
  const postsWp = await db.execute(sql`
    select count(*)::int as c
    from posts
    where body ~* 'wp-content/uploads'
  `);
  const pagesWp = await db.execute(sql`
    select count(*)::int as c
    from pages
    where body ~* 'wp-content/uploads'
  `);
  console.log("products body wp-content:", bodyWpCount);
  console.log("posts body wp-content:", postsWp);
  console.log("pages body wp-content:", pagesWp);

  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
