import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { listingPageSeo } from "@/db/schema";
import { mediaItems } from "@/lib/cms/queries";
import { mediaDeliveryUrl } from "@/lib/media-url";
import { siteOrigin } from "@/lib/paths";

export const listingPaths = ["/", "/products/", "/blogs/", "/city/", "/exports/", "/catalogue/", "/gallery/", "/certificates/"] as const;

export async function listingSeoRecord(path: string) {
  const [row] = await getDb().select().from(listingPageSeo).where(eq(listingPageSeo.path, path));
  return row;
}

export async function listingMetadata(path: string, defaults: Metadata): Promise<Metadata> {
  const row = await listingSeoRecord(path);
  if (!row) return defaults;
  const [image] = row.ogImageId ? await mediaItems([row.ogImageId]) : [];
  const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : siteOrigin();
  const imageUrl = image && new URL(mediaDeliveryUrl(image), origin).href;
  const robots = typeof defaults.robots === "object" ? defaults.robots : {};
  const title = row.ogTitle || row.seoTitle;
  const description = row.ogDescription || row.seoDescription;
  return {
    ...defaults,
    title: row.seoTitle ? { absolute: row.seoTitle } : defaults.title,
    description: row.seoDescription || defaults.description,
    keywords: row.focusKeyword ? row.focusKeyword.split(",").map(word => word.trim()).filter(Boolean) : defaults.keywords,
    alternates: row.canonicalUrl ? { ...defaults.alternates, canonical: row.canonicalUrl } : defaults.alternates,
    robots: row.robotsIndex == null && row.robotsFollow == null ? defaults.robots : {
      ...robots, index: row.robotsIndex ?? robots?.index ?? true, follow: row.robotsFollow ?? robots?.follow ?? true,
    },
    openGraph: {
      ...defaults.openGraph,
      ...(title && { title }), ...(description && { description }),
      ...(row.canonicalUrl && { url: row.canonicalUrl }), ...(imageUrl && { images: [imageUrl] }),
    },
    twitter: {
      ...defaults.twitter,
      ...(title && { title }), ...(description && { description }), ...(imageUrl && { images: [imageUrl] }),
    },
  };
}
