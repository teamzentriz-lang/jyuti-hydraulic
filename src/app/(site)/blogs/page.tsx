import { listingMetadata } from "@/lib/cms/listing-seo";
import type { Metadata } from "next";
import Link from "next/link";
import { contentMetadata } from "@/components/site/content-view";
import {
  countPublishedPosts,
  getSettings,
  getSiteLabels,
  publishedPosts,
} from "@/lib/cms/queries";
import { resolvePublishedContentByPath } from "@/lib/cms/published-content";
import { getSite } from "@/lib/cms/site";
import { publicPath } from "@/lib/paths";
import { sitePageMetadata } from "@/lib/site-metadata";

const PAGE_SIZE = 24;

export async function generateMetadata(): Promise<Metadata> {
  return listingMetadata("/blogs/", await defaultMetadata());
}

async function defaultMetadata(): Promise<Metadata> {
  const content = await resolvePublishedContentByPath("blogs");
  if (content) {
    const site = await getSite();
    return contentMetadata(content, site.settings.companyName);
  }
  const settings = await getSettings();
  return sitePageMetadata({
    companyName: settings.companyName,
    path: "blogs",
    title: "Insights & Articles",
    description:
      "Hydraulic product guidance, maintenance knowledge and engineering insights from Jyoti Hydraulic.",
    keywords: [
      "hydraulic blog",
      "hydraulic engineering",
      "industrial hydraulic insights",
    ],
  });
}

function BlogCard({
  post,
  featured = false,
}: {
  post: Awaited<ReturnType<typeof publishedPosts>>[number];
  featured?: boolean;
}) {
  return (
    <article className={`blog-card ${featured ? "blog-card--featured" : ""}`}>
      <Link
        href={publicPath(post.path)}
        className="blog-card__media"
        aria-label={post.title}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={post.coverUrl || "/placeholders/product.svg"}
          alt={post.coverAlt || post.title}
        />
        <span className="blog-card__badge">Industry Insights</span>
      </Link>
      <div className="blog-card__content">
        <div className="blog-card__meta">
          {post.publishedAt ? (
            <time>
              {post.publishedAt.toLocaleDateString("en-IN", {
                timeZone: post.legacyId ? "UTC" : "Asia/Kolkata",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </time>
          ) : (
            <span>Latest article</span>
          )}
          {post.readingTime ? <span>{post.readingTime} min read</span> : null}
        </div>
        <h2>
          <Link href={publicPath(post.path)}>{post.title}</Link>
        </h2>
        {post.excerpt ? (
          <p>{post.excerpt}</p>
        ) : (
          <p>
            Explore practical insights, product knowledge and engineering
            guidance from Jyoti Hydraulic.
          </p>
        )}
        <Link href={publicPath(post.path)} className="blog-card__link">
          Read Article <span aria-hidden>→</span>
        </Link>
      </div>
    </article>
  );
}

function blogsHref(page: number, search: string) {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/blogs/?${query}` : "/blogs/";
}

export default async function BlogsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const query = await searchParams;
  const search = query.q?.trim() ?? "";
  const requestedPage = Number.parseInt(query.page || "1", 10);
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [total, cmsPage, labels] = await Promise.all([
    countPublishedPosts(false, search),
    resolvePublishedContentByPath("blogs"),
    getSiteLabels(),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const posts = await publishedPosts(
    PAGE_SIZE,
    false,
    search,
    (currentPage - 1) * PAGE_SIZE,
  );
  const rawSummary = cmsPage?.summary?.trim();
  const pageSummary =
    rawSummary && rawSummary.length < 220
      ? rawSummary
      : "Explore technical guides, hydraulic product insights and practical advice from our engineering team.";

  return (
    <main className="listing-page blogs-page">
      <div className="site-page-banner">
        <div className="site-container page-banner-inner">
          <p className="page-kicker">{labels.blogEyebrow}</p>
          <h1>{cmsPage?.title || labels.blogTitle}</h1>
          <p>{pageSummary}</p>
        </div>
      </div>
      <div className="site-container blog-index">
        <form
          className="insights-search blog-index__search"
          action="/blogs/"
          method="get"
        >
          <input
            name="q"
            defaultValue={search}
            placeholder={labels.blogSearchPlaceholder}
            aria-label={labels.blogSearchPlaceholder}
            suppressHydrationWarning
          />
        </form>
        <div className="blog-index__heading">
          <div>
            <p className="section-label">{labels.blogLatestEyebrow}</p>
            <h2>{labels.blogLatestTitle}</h2>
          </div>
          <p>
            {total
              ? `${total} articles${search ? ` matching “${search}”` : ""}.`
              : labels.blogLatestDescription}
          </p>
        </div>
        {posts.length ? (
          <>
            <ul className="blog-grid">
              {posts.map((post, index) => (
                <li
                  key={post.id}
                  className={
                    currentPage === 1 && index === 0
                      ? "blog-grid__featured"
                      : ""
                  }
                >
                  <BlogCard
                    post={post}
                    featured={currentPage === 1 && index === 0}
                  />
                </li>
              ))}
            </ul>
            {totalPages > 1 ? (
              <nav className="blog-pagination" aria-label="Blog pages">
                {currentPage > 1 ? (
                  <Link
                    href={blogsHref(currentPage - 1, search)}
                    className="blog-pagination__link"
                  >
                    ← Previous
                  </Link>
                ) : (
                  <span className="blog-pagination__link is-disabled">
                    ← Previous
                  </span>
                )}
                <span className="blog-pagination__status">
                  Page {currentPage} of {totalPages}
                </span>
                {currentPage < totalPages ? (
                  <Link
                    href={blogsHref(currentPage + 1, search)}
                    className="blog-pagination__link"
                  >
                    Next →
                  </Link>
                ) : (
                  <span className="blog-pagination__link is-disabled">
                    Next →
                  </span>
                )}
              </nav>
            ) : null}
          </>
        ) : (
          <div className="blog-empty">
            <h2>
              {search
                ? `No articles match “${search}”`
                : "Articles are coming soon"}
            </h2>
            <p>
              {search
                ? "Try a different word, or browse the latest articles."
                : "Our engineering team is preparing useful industry resources."}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
