import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pages } from "@/db/schema";
import { extractYoutubeVideos, youtubeEmbedUrl, youtubeThumbUrl } from "@/lib/cms/gallery-videos";

export async function galleryVideosFromCms() {
  const db = getDb();
  const [row] = await db
    .select({
      body: pages.body,
      excerpt: pages.excerpt,
      description: pages.shortDescription,
      seoDescription: pages.seoDescription,
      customContent: pages.customContent,
    })
    .from(pages)
    .where(and(eq(pages.path, "gallery"), eq(pages.status, "published")))
    .limit(1);
  const stored = row?.customContent?.galleryVideos;
  if (Array.isArray(stored) && stored.length) {
    return stored.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const record = item as { id?: unknown; title?: unknown };
      if (typeof record.id !== "string" || !record.id) return [];
      return [
        {
          id: record.id,
          title:
            typeof record.title === "string" && record.title.trim()
              ? record.title
              : "Gallery video",
        },
      ];
    });
  }
  return extractYoutubeVideos([row?.body, row?.description, row?.excerpt, row?.seoDescription].join("\n")).map((item) => ({
    id: item.id,
    title: item.title,
  }));
}

export function GalleryVideos({ videos }: { videos: { id: string; title: string }[] }) {
  if (!videos.length) return null;
  return (
    <section className="gallery-videos about-in" aria-labelledby="gallery-videos-title">
      <div className="media-library__heading">
        <div>
          <p className="section-label">Video</p>
          <h2 id="gallery-videos-title">Watch our hydraulic systems in action</h2>
        </div>
      </div>
      <ul className="gallery-video-grid">
        {videos.map((video) => (
          <li key={video.id}>
            <div className="gallery-video-card">
              <iframe
                src={youtubeEmbedUrl(video.id)}
                title={video.title}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={youtubeThumbUrl(video.id)}
                alt=""
                className="gallery-video-card__fallback"
                hidden
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
