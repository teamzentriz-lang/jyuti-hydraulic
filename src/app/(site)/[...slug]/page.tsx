import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { fallbackAboutContent } from "@/components/site/about-view";
import { ContentView, contentMetadata } from "@/components/site/content-view";
import { cataloguesForSite, getCataloguePdfUrl } from "@/lib/cms/queries";
import {
  findActiveRedirect,
  getSite,
  resolvePublishedContent,
} from "@/lib/cms/site";
import { mediaDeliveryUrl } from "@/lib/media-url";
import { siteOrigin } from "@/lib/paths";

type PageProps = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const content =
    (await resolvePublishedContent(slug)) ??
    (slug.length === 1 && slug[0] === "about-us" ? fallbackAboutContent : null);
  if (!content) {
    const rule = await findActiveRedirect(`/${slug.join("/")}/`);
    if (rule) redirect(rule.toPath);
    notFound();
  }
  const site = await getSite();
  const metadata = contentMetadata(content, site.settings.companyName);
  if (content.kind === "location") {
    const image = content.ogImage ?? content.image ?? site.logo;
    const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : siteOrigin();
    const url = new URL(image ? mediaDeliveryUrl(image) : "/brand/logo.jpg", origin).href;
    metadata.openGraph.images = [{ url }];
    metadata.twitter.images = [url];
  }
  return metadata;
}

export default async function CmsRoutePage({
  params,
  searchParams,
}: PageProps & { searchParams: Promise<{ product?: string; productId?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const requestPath = `/${slug.join("/")}/`;
  const rule = await findActiveRedirect(requestPath);
  if (rule) {
    if (/^https?:\/\//i.test(rule.toPath)) redirect(rule.toPath);
    redirect(rule.toPath);
  }

  const content =
    (await resolvePublishedContent(slug)) ??
    (slug.length === 1 && slug[0] === "about-us" ? fallbackAboutContent : null);
  if (!content) notFound();

  const cataloguePdfUrl =
    content.kind === "page" && content.path === "catalogue"
      ? await getCataloguePdfUrl()
      : null;
  const catalogues =
    content.kind === "page" && content.path === "catalogue"
      ? await cataloguesForSite()
      : [];

  return (
    <ContentView
      content={content}
      cataloguePdfUrl={cataloguePdfUrl}
      catalogues={catalogues}
      inquiryProductId={query.productId}
      inquirySubject={query.product ?? ""}
    />
  );
}
