import "dotenv/config";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { media } from "@/db/schema";

async function main() {
  const id = "f8541006-48e4-4fb0-9ac6-f58ea37aa9d3";
  const raw = process.env.DATABASE_URL;
  let dbTarget = "(missing)";
  if (raw) {
    try {
      const u = new URL(raw);
      dbTarget = `${u.hostname}${u.pathname}`;
    } catch {
      dbTarget = "(unparseable)";
    }
  }
  console.log("db_target", dbTarget);

  const db = getDb();
  const [row] = await db
    .select({
      id: media.id,
      storageDriver: media.storageDriver,
      url: media.url,
      storageKey: media.storageKey,
      legacyUrl: media.legacyUrl,
      filename: media.filename,
      mimeType: media.mimeType,
      size: media.size,
    })
    .from(media)
    .where(eq(media.id, id))
    .limit(1);

  console.log(JSON.stringify(row ?? null, null, 2));
  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
