import Link from "next/link";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { CmsImage } from "@/components/site/cms-image";
import { ProductGallery } from "./product-gallery";
import { mediaDeliveryUrl } from "@/lib/media-url";
import { QuoteForm } from "@/components/site/quote-form";
import { RichTextHtml } from "@/components/site/rich-text-html";
import { cleanPublicExcerpt, cleanPublicTitle } from "@/lib/cms/clean-copy";
import { removeOpeningArticleTitle } from "@/lib/cms/product-article";
import { getHome, publishedPosts } from "@/lib/cms/queries";
import { defaultClients } from "@/lib/brand";
import { ClientRail } from "./client-rail";
import type { PublishedContent } from "@/lib/cms/published-content";

function formatDate(value: string | undefined, timeZone = "Asia/Kolkata") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export async function StoryView({ content }: { content: PublishedContent }) {
  const isPost = content.kind === "post";
  const kicker = isPost
    ? "Insights"
    : content.kind === "location"
      ? "Locations"
      : "Exports";
  const date = formatDate(content.meta?.publishedAt, content.meta?.publicationZone);
  const chips = [
    content.meta?.locationName,
    content.meta?.region,
    content.meta?.country,
    content.meta?.productLine,
  ].filter((item): item is string => Boolean(item));
  const title = cleanPublicTitle(content.title);
  const articleBody = isPost
    ? removeOpeningArticleTitle(content.body, content.title)
    : content.body;
  const lead = cleanPublicExcerpt(content.summary ?? "", 320);
  const cover = content.cover ?? content.hero ?? null;
  const recentPosts = isPost
    ? (await publishedPosts(4)).filter((post) => post.path !== content.path).slice(0, 3)
    : [];

  const meta = content.meta ?? {};
  const authorName = meta.author?.trim();
  const authorRole = meta.authorRole?.trim();
  const authorUrl = meta.authorUrl?.trim();
  const reviewedByName = meta.reviewedByName?.trim();
  const reviewedByRole = meta.reviewedByRole?.trim();
  const reviewedByUrl = meta.reviewedByUrl?.trim();
  const verifiedByName = meta.verifiedByName?.trim();
  const verifiedByRole = meta.verifiedByRole?.trim();
  const verifiedByUrl = meta.verifiedByUrl?.trim();

  if (content.kind === "location" || content.kind === "export") {
    const [posts, home] = await Promise.all([publishedPosts(3), getHome()]);
    const place =
      content.kind === "location"
        ? [content.meta?.locationName, content.meta?.region]
            .filter(Boolean)
            .filter((value, index, list) => list.indexOf(value) === index)
            .join(", ")
        : [content.meta?.country, content.meta?.productLine]
            .filter(Boolean)
            .join(" · ");
    const hub =
      content.kind === "location"
        ? { href: "/city/", label: "City" }
        : { href: "/exports/", label: "Exports" };

    return (
      <main className="product-page location-page">
        <section className="site-page-banner catalogue-page-banner">
          <div className="site-container page-banner-inner">
            <div className="catalogue-banner-crumbs">
              <Breadcrumbs
                items={[
                  { href: "/", label: "Home" },
                  hub,
                  { label: title },
                ]}
              />
            </div>
            <h1 className="catalogue-banner-title">{title}</h1>
            <p className="catalogue-banner-subtitle">
              {place || "Jyoti Hydraulic, Faridabad"}
            </p>
          </div>
        </section>
        <div className="site-container product-content-grid location-page__content">
          <article className="product-page__detail location-page__article catalogue-bottom-content__card">
            {content.image ? (
              <figure className="location-page__product-figure">
                <ProductGallery images={[{ id: content.image.id, src: mediaDeliveryUrl(content.image), alt: title }]} />
                <figcaption>{content.meta?.productLine || title}</figcaption>
              </figure>
            ) : null}
            <RichTextHtml html={content.body} className="product-prose rich-text" />
          </article>
          <aside className="product-quote-card" aria-labelledby="location-quote-title">
            <h2 id="location-quote-title">Get a Quote</h2>
            <p>Share your requirement and our team will contact you.</p>
            <QuoteForm subject={title} pagePath={`/${content.path}/`} />
          </aside>
        </div>
        <RecentBlogs recentPosts={posts} heading="Our Blog" />
        <ClientRail clientLogos={home.clientLogos?.length ? home.clientLogos : defaultClients} />
      </main>
    );
  }

  return (
    <main className={`story-page ${isPost ? "story-page--post" : ""}`}>
      {isPost ? (
        <header className="story-page__title-strip">
          <div className="site-container story-page__title-inner">
            <p className="page-kicker">{kicker}</p>
            <h1>{title}</h1>
            <ul className="story-meta__list" aria-label="Article metadata">
              {date ? (
                <li className="story-meta__item">
                  <span className="story-meta__bullet" aria-hidden="true" />
                  <time dateTime={meta.publishedAt}>Published {date}</time>
                </li>
              ) : null}
              {authorName ? (
                <li className="story-meta__item">
                  <span className="story-meta__bullet" aria-hidden="true" />
                  <span>
                    Written by{" "}
                    {authorUrl ? (
                      <a
                        href={authorUrl}
                        className="story-meta__link"
                        {...(authorUrl.startsWith("http")
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        {authorName}
                      </a>
                    ) : (
                      <span className="story-meta__name">{authorName}</span>
                    )}
                    {authorRole ? ` (${authorRole})` : null}
                  </span>
                </li>
              ) : null}
              {reviewedByName ? (
                <li className="story-meta__item">
                  <span className="story-meta__bullet" aria-hidden="true" />
                  <span>
                    Reviewed by{" "}
                    {reviewedByUrl ? (
                      <a
                        href={reviewedByUrl}
                        className="story-meta__link"
                        {...(reviewedByUrl.startsWith("http")
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        {reviewedByName}
                      </a>
                    ) : (
                      <span className="story-meta__name">{reviewedByName}</span>
                    )}
                    {reviewedByRole ? ` (${reviewedByRole})` : null}
                  </span>
                </li>
              ) : null}
              {verifiedByName ? (
                <li className="story-meta__item">
                  <span className="story-meta__bullet" aria-hidden="true" />
                  <span>
                    Verified by{" "}
                    {verifiedByUrl ? (
                      <a
                        href={verifiedByUrl}
                        className="story-meta__link"
                        {...(verifiedByUrl.startsWith("http")
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        {verifiedByName}
                      </a>
                    ) : (
                      <span className="story-meta__name">{verifiedByName}</span>
                    )}
                    {verifiedByRole ? ` , ${verifiedByRole}` : null}
                  </span>
                </li>
              ) : null}
            </ul>
          </div>
        </header>
      ) : (
        <div className="site-page-banner">
          <div className="site-container page-banner-inner">
            <p className="page-kicker">{kicker}</p>
            <h1>{title}</h1>
            {date ? <p className="story-page__date">{date}</p> : null}
            {lead ? <p>{lead}</p> : null}
            {chips.length ? (
              <ul className="story-page__chips">
                {chips.map((chip) => (
                  <li key={chip}>{chip}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      )}
      <div
        className={`site-container story-page__body ${isPost ? "story-page__body--post" : ""}`}
      >
        <div className="story-page__main">
          {cover ? (
            <CmsImage
              item={cover}
              alt={content.title}
              className="story-page__cover"
            />
          ) : null}
          {articleBody.trim() ? (
            <article className="story-page__article">
              <RichTextHtml
                html={articleBody}
                className="rich-text story-prose"
              />
            </article>
          ) : null}
        </div>
        {isPost ? (
          <aside
            className="story-page__enquiry"
            aria-labelledby="story-enquiry-title"
          >
            <h2 id="story-enquiry-title">Enquire Now</h2>
            <p>
              Tell us what you need. Our hydraulic experts will get back to you.
            </p>
            <QuoteForm subject={title} pagePath={`/${content.path}/`} />
          </aside>
        ) : null}
        <div className="story-page__actions">
          <Link
            href={isPost ? "/blogs/" : "/products/"}
            className="site-btn-outline"
          >
            {isPost ? "All articles" : "Browse products"}
          </Link>
          <Link href="/contact/" className="site-btn-primary">
            Request a quote
          </Link>
        </div>
      </div>
      {isPost && <RecentBlogs recentPosts={recentPosts} heading="Recent blogs" />}
    </main>
  );
}

function RecentBlogs({ recentPosts, heading }: {
  recentPosts: Awaited<ReturnType<typeof publishedPosts>>;
  heading: string;
}) {
  if (!recentPosts.length) return null;
  return (
    <section className="story-recent-posts site-container" aria-labelledby="story-recent-posts-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow dark">Knowledge centre</p>
          <h2 id="story-recent-posts-title">{heading}</h2>
        </div>
        <Link href="/blogs/" className="site-btn-outline">View all blogs <span aria-hidden>→</span></Link>
      </div>
      <ul className="story-recent-posts__grid">
        {recentPosts.map((post) => {
          const postPath = post.path.startsWith("/") ? post.path : `/${post.path}/`;
          return (
            <li key={post.id} className="blog-card">
              <Link href={postPath} className="blog-card__media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.coverUrl || "/placeholders/product.svg"} alt={post.coverAlt || post.title} loading="lazy" />
              </Link>
              <div className="blog-card__content">
                <h2><Link href={postPath}>{cleanPublicTitle(post.title)}</Link></h2>
                {post.excerpt ? <p>{cleanPublicExcerpt(post.excerpt, 150)}</p> : null}
                <Link href={postPath} className="blog-card__link">Read more <span aria-hidden>→</span></Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
