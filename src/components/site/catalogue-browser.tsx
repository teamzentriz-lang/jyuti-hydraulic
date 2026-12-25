"use client";

import Link from "next/link";
import { ClientRail } from "./client-rail";
import { ProductGallery } from "./product-gallery";
import { categoryLeadPhoto } from "@/lib/cms/page-photos";
import { useMemo, useState, type CSSProperties } from "react";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { AboutFaq } from "@/components/site/about-faq";
import { cleanPublicExcerpt, cleanPublicTitle } from "@/lib/cms/clean-copy";
import { publicPath } from "@/lib/paths";
import { RichTextHtml } from "@/components/site/rich-text-html";

export type CatalogueCard = {
  id: string;
  title: string;
  path: string;
  summary: string;
  imageUrl: string | null;
  imageAlt: string;
  cta: string;
  chip: string;
  groupIds?: string[];
  scope: "group" | "item";
};

export type CatalogueChip = {
  id: string;
  label: string;
  href?: string;
};

export function CatalogueBrowser({
  title,
  subtitle = "ISO-9001:2015 Certified Company",
  summary,
  body,
  chips,
  cards,
  listingOrder,
  groupOrder,
  batchSize = 12,
  moreLabel = "View More",
  initialQuery = "",
  initialChip = "all",
  activeChip,
  crumbs,
  bannerImageUrl,
  clientLogos = [],
  faqs = [],
}: {
  title: string;
  subtitle?: string;
  summary?: string;
  body?: string;
  chips: CatalogueChip[];
  cards: CatalogueCard[];
  groupOrder?: Record<string, string[]>;
  listingOrder?: string[];
  batchSize?: number;
  moreLabel?: string;
  initialQuery?: string;
  initialChip?: string;
  activeChip?: string;
  crumbs?: { href?: string; label: string; preserveLabel?: boolean }[];
  bannerImageUrl?: string;
  clientLogos?: { name: string; logo: string }[];
  faqs?: { question: string; answer: string }[];
}) {
  const [query, setQuery] = useState(initialQuery);
  const [chip, setChip] = useState(initialChip);
  const [limit, setLimit] = useState(batchSize);
  const linked = chips.some((item) => item.href);
  const selected = linked ? (activeChip ?? "all") : chip;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!linked && !q && selected === "all" && listingOrder) {
      const byId = new Map(cards.map(card => [card.id, card]));
      return listingOrder.flatMap(id => byId.get(id) ?? []);
    }
    const matching = cards.filter((card) => {
      const matchesQuery =
        !q ||
        `${card.title} ${card.summary}`.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (q) return true;
      if (linked) return true;
      if (selected === "all") return card.scope === "group";
      return card.scope === "item" && (card.chip === selected || card.groupIds?.includes(selected));
    });
    const order = groupOrder?.[selected];
    if (!order || q || linked) return matching;
    const ranks = new Map(order.map((id, index) => [id, index]));
    return matching.sort((a, b) => (ranks.get(a.id) ?? -1) - (ranks.get(b.id) ?? -1));
  }, [cards, linked, query, selected, listingOrder, groupOrder]);

  const shown =
    !linked && selected !== "all" && !query.trim() && visible.length === 0
      ? cards.filter((card) => card.scope === "group" && card.chip === selected)
      : visible;

  const summaryCopy = cleanPublicExcerpt(summary ?? "", 420);
  const standalone = linked && !cards.length;
  const lead = standalone ? categoryLeadPhoto(body ?? "") : null;
  const photo = standalone ? lead?.src ?? bannerImageUrl : undefined;
  const bodyMarkup = lead?.body ?? body?.trim() ?? "";
  const hasBottomContent = Boolean(bodyMarkup || summaryCopy || photo);
  const contentSection = hasBottomContent ? (
    <section className="catalogue-bottom-content" aria-labelledby="cat-desc-title">
      <div className="catalogue-bottom-content__card">
        <div className="catalogue-bottom-content__header">
          <p className="eyebrow dark">Category Overview</p>
          <h2 id="cat-desc-title">About {title}</h2>
        </div>
        {photo && (
          <figure className="location-page__product-figure">
            <ProductGallery images={[{ id: photo, src: photo, alt: title }]} />
          </figure>
        )}
        {!bodyMarkup && summaryCopy ? (
          <div className="catalogue-bottom-content__summary">
            <p>{summaryCopy}</p>
          </div>
        ) : null}
        {bodyMarkup ? <RichTextHtml html={bodyMarkup} className="catalogue-bottom-content__body rich-text" /> : null}
      </div>
    </section>
  ) : null;

  return (
    <div className="catalogue-browser-root">
      {/* 1. Full-width top banner strip (Image 3 design) */}
      <section
        className="site-page-banner catalogue-page-banner"
        aria-label="Page Header"
        style={
          bannerImageUrl
            ? ({ "--catalogue-banner-image": `url("${bannerImageUrl}")` } as CSSProperties)
            : undefined
        }
      >
        <div className="site-container page-banner-inner">
          {crumbs?.length ? (
            <div className="catalogue-banner-crumbs">
              <Breadcrumbs items={crumbs} />
            </div>
          ) : null}
          <h1 className="catalogue-banner-title">{title}</h1>
          {subtitle ? <p className="catalogue-banner-subtitle">{subtitle}</p> : null}
        </div>
      </section>

      {/* 2. Main product listing & filtering section */}
      <main className="catalogue-page">
        <div className="site-container catalogue-page__inner">
          <div className="catalogue-controls">
            {chips.length ? (
              <div className="catalogue-chips" role="tablist" aria-label="Product groups">
                {chips.map((item) =>
                  item.href ? (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={item.id === selected ? "is-active" : ""}
                      aria-current={item.id === selected ? "page" : undefined}
                    >
                      {cleanPublicTitle(item.label)}
                    </Link>
                  ) : (
                    <button
                      key={item.id}
                      type="button"
                      className={item.id === selected ? "is-active" : ""}
                      aria-pressed={item.id === selected}
                      onClick={() => {
                        setChip(item.id);
                        setQuery("");
                        setLimit(batchSize);
                      }}
                    >
                      {cleanPublicTitle(item.label)}
                    </button>
                  ),
                )}
              </div>
            ) : null}
            <form
              className="catalogue-search"
              action="/products/"
              onSubmit={(event) => {
                if (!linked) event.preventDefault();
              }}
            >
              <span aria-hidden>⌕</span>
              <input
                name="q"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLimit(batchSize);
                }}
                placeholder="Search products..."
                aria-label="Search products"
              />
            </form>
          </div>

          {shown.length ? (
            <ul className="catalogue-grid" id="catalogue-results">
              {shown.slice(0, limit).map((card) => {
                const excerpt = cleanPublicExcerpt(card.summary, 180);
                return (
                  <li key={`${card.scope}-${card.id}`}>
                    <article className="catalogue-card">
                      <Link href={publicPath(card.path)} className="catalogue-card__media">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={card.imageUrl || "/placeholders/product.svg"}
                          alt={card.imageAlt || card.title}
                          loading="lazy"
                          decoding="async"
                        />
                      </Link>
                      <div className="catalogue-card__body">
                        <h2>
                          <Link href={publicPath(card.path)}>
                            {card.scope === "item" ? card.title : cleanPublicTitle(card.title)}
                          </Link>
                        </h2>
                        {excerpt ? <p>{excerpt}</p> : null}
                        <Link href={publicPath(card.path)} className="catalogue-card__cta">
                          {card.cta} <span aria-hidden>→</span>
                        </Link>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          ) : query.trim() ? (
            <div className="catalogue-empty">
              <h2>No matching products</h2>
              <button type="button" className="site-btn-outline" onClick={() => setQuery("")}>Clear search</button>
            </div>
          ) : hasBottomContent ? null : (
            <Link href="/contact/" className="site-btn-outline">Contact us for product details</Link>
          )}

          {shown.length > batchSize && (
            <div className="mt-8 flex flex-col items-center gap-3">
              <span className="text-sm text-muted" role="status">
                Showing {Math.min(limit, shown.length)} of {shown.length}
              </span>
              {limit < shown.length && (
                <button type="button" className="site-btn-primary" aria-controls="catalogue-results"
                  onClick={() => setLimit(current => current + batchSize)}>
                  {moreLabel}
                </button>
              )}
            </div>
          )}
          {contentSection}
        </div>
      </main>
      <ClientRail clientLogos={clientLogos} />
      {faqs.length ? (
        <section className="category-faq-section" aria-labelledby="category-faq-title">
          <div className="site-container">
            <div className="category-faq-heading">
              <p className="eyebrow dark">Helpful answers</p>
              <h2 id="category-faq-title">Frequently Asked Questions</h2>
            </div>
            <AboutFaq
              items={faqs.map((item) => ({
                title: item.question,
                body: item.answer,
              }))}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}

