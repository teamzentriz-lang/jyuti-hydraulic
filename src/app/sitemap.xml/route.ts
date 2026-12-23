import { eq, max } from "drizzle-orm";
import { catalogues, certificates, galleryItems, homeContent, siteSettings } from "@/db/schema";
import { sitemapXml } from "@/lib/sitemap-xml";
import { getDb } from "@/db";
import { pages, posts, products, productCategories, locationPages, exportPages, listingPageSeo, redirects } from "@/db/schema";
import { listingPaths } from "@/lib/cms/listing-seo";
import { legacyProductPaths } from "@/lib/footer-product-paths";
import { publicPath, siteOrigin } from "@/lib/paths";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const origin = siteOrigin();
  const tables = [pages, posts, products, productCategories, locationPages, exportPages] as const;
  const [groups, overrides, rules, [home], [gallery], [certs], [docs], [settings]] = await Promise.all([
    Promise.all(tables.map(table => db.select({
      path: table.path,
      index: table.robotsIndex,
      canonical: table.canonicalUrl,
      updatedAt: table.updatedAt,
    }).from(table).where(eq(table.status, "published")))),
    db.select().from(listingPageSeo),
    db.select({ from: redirects.fromPath }).from(redirects).where(eq(redirects.active, true)),
    db.select({ date: max(homeContent.updatedAt) }).from(homeContent),
    db.select({ date: max(galleryItems.updatedAt) }).from(galleryItems),
    db.select({ date: max(certificates.updatedAt) }).from(certificates).where(eq(certificates.status, "published")),
    db.select({ date: max(catalogues.updatedAt) }).from(catalogues).where(eq(catalogues.status, "published")),
    db.select({ date: max(siteSettings.updatedAt) }).from(siteSettings),
  ]);
  const entries = new Map<string, {
    index: boolean;
    canonical: string | null;
    updatedAt?: Date;
  }>();
  const latest = (...dates: (Date | null | undefined)[]) =>
    dates.reduce<Date | undefined>((last, date) => date && (!last || date > last) ? date : last, undefined);
  const [, blogs, machines, categories, cities, exports] = groups;
  const listingDates: Record<string, Date | null | undefined> = {
    "/": home.date,
    "/blogs/": latest(...blogs.map(row => row.updatedAt)),
    "/products/": latest(...[...machines, ...categories].map(row => row.updatedAt)),
    "/city/": latest(...cities.map(row => row.updatedAt)),
    "/exports/": latest(...exports.map(row => row.updatedAt)),
    "/gallery/": gallery.date,
    "/certificates/": certs.date,
    "/catalogue/": docs.date ?? settings.date,
  };
  for (const path of [...listingPaths, "/video/", "/privacy/"]) {
    entries.set(path, { index: true, canonical: null, updatedAt: listingDates[path] ?? undefined });
  }
  for (const row of groups.flat()) {
    entries.set(publicPath(row.path), {
      index: row.index,
      canonical: row.canonical,
      updatedAt: latest(row.updatedAt, listingDates[publicPath(row.path)]),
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
  const urls = [...entries].flatMap(([path, entry]) => {
    const url = origin + path;
    if (!entry.index) return [];
    if (entry.canonical && URL.canParse(entry.canonical, origin)) {
      const canonical = new URL(entry.canonical, origin);
      if (canonical.origin !== new URL(origin).origin || publicPath(canonical.pathname) !== path) return [];
    }
    return [{
      url,
      lastModified: entry.updatedAt,
    }];
  });
  return new Response(sitemapXml(urls), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
