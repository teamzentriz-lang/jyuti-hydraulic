import { listingMetadata } from "@/lib/cms/listing-seo";
import type { Metadata } from "next";
import { AboutReveal } from "@/components/site/about-reveal";
import { contentMetadata } from "@/components/site/content-view";
import { GalleryGrid, type GalleryCard } from "@/components/site/gallery-grid";
import { galleryForSite, getSettings } from "@/lib/cms/queries";
import { resolvePublishedContentByPath } from "@/lib/cms/published-content";
import { getSite } from "@/lib/cms/site";
import { isImageMimeType } from "@/lib/media-upload";
import { mediaDeliveryUrl } from "@/lib/media-url";
import { siteOrigin } from "@/lib/paths";

export async function generateMetadata(): Promise<Metadata> {
  return listingMetadata("/gallery/", await defaultMetadata());
}

async function defaultMetadata(): Promise<Metadata> {
  const content = await resolvePublishedContentByPath("gallery");
  if (content)
    return contentMetadata(content, (await getSite()).settings.companyName);
  return {
    title: `Gallery | ${(await getSettings()).companyName}`,
    alternates: { canonical: `${siteOrigin()}/gallery/` },
    robots: { index: true, follow: true },
  };
}

export default async function GalleryPage() {
  const [items, page] = await Promise.all([
    galleryForSite(),
    resolvePublishedContentByPath("gallery"),
  ]);
  const rawSummary = page?.summary?.trim() ?? "";
  const summary =
    rawSummary.length > 40 &&
    rawSummary.length < 180 &&
    /[.!?]/.test(rawSummary)
      ? rawSummary
      : "A closer look at our manufacturing capabilities, hydraulic systems, installations and engineering work.";
  const cards: GalleryCard[] = items.flatMap((item) => {
    if (!item.media || !isImageMimeType(item.media.mimeType)) return [];
    return [{
      id: item.id,
      title: item.title,
      caption: item.caption,
      src: mediaDeliveryUrl(item.media),
    }];
  });

  return (
    <main className="listing-page gallery-page motion-page">
      <AboutReveal />
      <div className="site-page-banner">
        <div className="site-container page-banner-inner">
          <p className="page-kicker about-in">Inside Jyoti Hydraulic</p>
          <h1 className="about-in" style={{ animationDelay: "80ms" }}>
            {page?.title || "Our Work in Action"}
          </h1>
          <p className="about-in" style={{ animationDelay: "160ms" }}>
            {summary}
          </p>
        </div>
      </div>
      <div className="site-container media-library">
        <div className="media-library__heading about-in">
          <div>
            <p className="section-label">Manufacturing &amp; installations</p>
            <h2>Photo Gallery</h2>
          </div>
          <p>
            Every image represents the people, processes and engineering behind
            our hydraulic solutions.
          </p>
        </div>
        {cards.length ? (
          <GalleryGrid items={cards} />
        ) : (
          <p>No photos are currently published.</p>
        )}
      </div>
    </main>
  );
}
