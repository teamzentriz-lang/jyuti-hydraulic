import "dotenv/config";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db";

type Hit = {
  table: string;
  id: string;
  path: string | null;
  title: string | null;
  sampleUrls: string[];
};

async function main() {
  const db = getDb();
  const hits: Hit[] = [];

  const productRows = await db.execute(sql`
    select id::text, path, title, body
    from products
    where body ~* 'wp-content/uploads'
  `);
  for (const row of productRows as unknown as { id: string; path: string; title: string; body: string }[]) {
    const sampleUrls = [...row.body.matchAll(/https?:\/\/[^"'>\s]*wp-content\/uploads[^"'>\s]*/gi)]
      .map((m) => m[0])
      .slice(0, 5);
    hits.push({ table: "products", id: row.id, path: row.path, title: row.title, sampleUrls });
  }

  const postRows = await db.execute(sql`
    select id::text, path, title, body
    from posts
    where body ~* 'wp-content/uploads'
  `);
  for (const row of postRows as unknown as { id: string; path: string; title: string; body: string }[]) {
    const sampleUrls = [...row.body.matchAll(/https?:\/\/[^"'>\s]*wp-content\/uploads[^"'>\s]*/gi)]
      .map((m) => m[0])
      .slice(0, 5);
    hits.push({ table: "posts", id: row.id, path: row.path, title: row.title, sampleUrls });
  }

  const pageRows = await db.execute(sql`
    select id::text, path, title, body
    from pages
    where body ~* 'wp-content/uploads'
  `);
  for (const row of pageRows as unknown as { id: string; path: string; title: string; body: string }[]) {
    const sampleUrls = [...row.body.matchAll(/https?:\/\/[^"'>\s]*wp-content\/uploads[^"'>\s]*/gi)]
      .map((m) => m[0])
      .slice(0, 5);
    hits.push({ table: "pages", id: row.id, path: row.path, title: row.title, sampleUrls });
  }

  const mediaSummary = await db.execute(sql`
    select
      count(*)::int as total,
      count(*) filter (where storage_driver = 'r2')::int as r2,
      count(*) filter (where storage_driver = 'local')::int as local,
      count(*) filter (where legacy_url ilike '%wp-content/uploads%')::int as has_wp_legacy,
      count(*) filter (where url ilike '%r2.dev%' or url ilike '%r2.cloudflarestorage.com%')::int as has_r2_url
    from media
  `);

  const report = {
    generatedAt: new Date().toISOString(),
    note: "READ-ONLY audit. No database rows were modified.",
    mediaSummary,
    richTextBodiesStillContainingWpUploads: {
      count: hits.length,
      hits,
    },
    proposedCodeFix:
      "Prefer /api/media/{id} or non-WP absolute media.url over legacy WordPress URLs when a media UUID exists.",
    databaseMutationRequiredForGallery: false,
    databaseMutationOptionalForRichTextBodies: hits.length > 0,
  };

  const reportsDir = path.join(process.cwd(), "reports");
  await mkdir(reportsDir, { recursive: true });
  const out = path.join(reportsDir, "legacy-url-image-audit.json");
  await writeFile(out, JSON.stringify(report, null, 2), "utf8");
  console.log(`Wrote ${out}`);
  console.log(`Rich-text bodies with wp-content: ${hits.length}`);
  console.log(mediaSummary);

  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
