import { galleryVideosFromCms, GalleryVideos } from "@/components/site/gallery-videos";
import { AboutReveal } from "@/components/site/about-reveal";
import { galleryForSite } from "@/lib/cms/queries";
import { isVideoMimeType } from "@/lib/media-upload";
import { mediaDeliveryUrl } from "@/lib/media-url";
import { siteOrigin } from "@/lib/paths";

export const metadata = {
  title: "Videos | Jyoti Hydraulic",
  description: "Watch Jyoti Hydraulic equipment demonstrations and see hydraulic power packs and lifting systems in use.",
  alternates: { canonical: siteOrigin() + "/video/" },
};

export default async function VideoPage() {
  const [videos, items] = await Promise.all([galleryVideosFromCms(), galleryForSite()]);
  const uploads = items.filter(item => item.media && isVideoMimeType(item.media.mimeType));
  return (
    <main className="listing-page gallery-page">
      <AboutReveal />
      <div className="site-page-banner"><div className="site-container page-banner-inner"><h1>Videos</h1></div></div>
      <div className="site-container media-library">
        <GalleryVideos videos={videos} />
        {uploads.map(item => item.media && (
          <figure key={item.id}>
            <video controls playsInline preload="metadata" src={mediaDeliveryUrl(item.media)} />
            <figcaption>{item.title}</figcaption>
          </figure>
        ))}
        {!videos.length && !uploads.length && <p>No videos are currently published.</p>}
      </div>
    </main>
  );
}
