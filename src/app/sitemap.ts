import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pages, posts, products, productCategories, locationPages, exportPages, listingPageSeo, redirects } from "@/db/schema";
import { listingPaths } from "@/lib/cms/listing-seo";
import { legacyProductPaths } from "@/lib/footer-product-paths";
import { publicPath, siteOrigin } from "@/lib/paths";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = getDb();
  const origin = siteOrigin();
  const tables = [pages, posts, products, productCategories, locationPages, exportPages] as const;
  const [groups, overrides, rules] = await Promise.all([
    Promise.all(tables.map(table => db.select({
      path: table.path,
      index: table.robotsIndex,
      canonical: table.canonicalUrl,
      updatedAt: table.updatedAt,
    }).from(table).where(eq(table.status, "published")))),
    db.select().from(listingPageSeo),
    db.select({ from: redirects.fromPath }).from(redirects).where(eq(redirects.active, true)),
  ]);
  const entries = new Map<string, {
    index: boolean;
    canonical: string | null;
    updatedAt: Date;
    priority: number;
  }>();
  const staticModified = new Date();
  for (const path of [...listingPaths, "/video/", "/privacy/"]) {
    entries.set(path, { index: true, canonical: null, updatedAt: staticModified, priority: 1 });
  }
  for (const row of groups.flat()) {
    entries.set(publicPath(row.path), {
      index: row.index,
      canonical: row.canonical,
      updatedAt: row.updatedAt ?? staticModified,
      priority: 1,
    });
  }
  for (const row of overrides) {
    const path = publicPath(row.path);
    const entry = entries.get(path);
    if (entry) {
      entries.set(path, {
        ...entry,
        index: row.robotsIndex ?? entry.index,
        canonical: row.canonicalUrl || entry.canonical,
      });
    }
  }
  for (const path of [...Object.keys(legacyProductPaths), "/videos/", ...rules.map(rule => rule.from)]) {
    entries.delete(publicPath(path));
  }
  return [...entries].flatMap(([path, entry]) => {
    const url = origin + path;
    if (!entry.index) return [];
    if (entry.canonical && URL.canParse(entry.canonical, origin)) {
      const canonical = new URL(entry.canonical, origin);
      if (canonical.origin !== new URL(origin).origin || publicPath(canonical.pathname) !== path) return [];
    }
    return [{
      url,
      lastModified: entry.updatedAt,
      priority: entry.priority,
    }];
  });
}
