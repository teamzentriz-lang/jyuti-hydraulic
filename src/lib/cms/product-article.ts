import { cleanPublicExcerpt } from "@/lib/cms/clean-copy";
import { cleanPageMedia } from "./page-photos";
import { removeLegacyBlogEmbed } from "@/lib/cms/legacy-blog-embed";

export {
  hasLegacyBlogEmbed,
  legacyBlogEmbedSnippet,
  removeLegacyBlogEmbed,
} from "@/lib/cms/legacy-blog-embed";

function plainContent(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeProductSummary(value: string) {
  let plain = value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cut = plain.search(
    /\b(?:our products|read more|get in touch|get your quote|contact with us|feel free to write|key features)\b/i,
  );
  if (cut > 0) plain = plain.slice(0, cut).trim();
  plain = plain
    .replace(/\+?\d[\d\s().-]{8,}\d/g, " ")
    .replace(/[\w.+-]+@[\w.-]+\.\w+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const repeated = plain.match(/^(.{12,100}?[.!?])(?:\s+\1)+/i);
  if (repeated) plain = repeated[1];
  return cleanPublicExcerpt(plain, 320);
}

// WordPress stored the first 2,000 characters of the article as its summary.
// Move one complete sentence to the summary only when the source confirms the overlap.
function copyText(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/\s+([.,!?])/g, "$1").replace(/\s+/g, " ").trim();
}

export function productCopy(title: string, summary: string, html: string, original = html) {
  const raw = copyText(summary);
  const body = html.trim().replace(/^<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>\s*/i,
    (block, _level, heading) => copyText(heading) === title.trim() && !/<a\b/i.test(heading) ? "" : block);
  const opening = body.match(/^((?:<h[1-6]\b[^>]*>(?:(?!<\/h[1-6]>)[\s\S])*<\/h[1-6]>\s*)*)(<p\b[^>]*>)([\s\S]*?)<\/p>\s*/i);
  const source = copyText(original);
  const excerpt = raw.replace(/\u2026$/, "").replace(/&[a-z]{1,2}$/i, "").replace(/ Our Blogs \d+ .{0,50}$/, "").trim();
  if (source === "Over View Content - Optional" && raw.startsWith(title + " ")) {
    const match = raw.slice(title.length + 1).match(/^(.{30,320}?[.!?])\s+(.+)$/);
    if (match) {
      const rest = match[2].replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      return { summary: match[1], overview: "<p>" + rest + "</p>" };
    }
  }
  const paragraph = opening?.[3] ?? "";
  const sentence = paragraph.match(/^([\s\S]*?[.!?])(?:\s+|$)/)?.[1] ?? "";
  const first = copyText(sentence);
  const imported = excerpt.length >= 40 && excerpt !== first && (source.includes(excerpt) ||
    (excerpt.startsWith(title + " ") && source.includes(excerpt.slice(title.length + 1))));
  const shortMatch = raw.length >= 40 && copyText(paragraph).replace(/^The /i, "") === raw.replace(/^The /i, "");
  if (opening && (imported || shortMatch) && first.length >= 30 && first.length <= 320 &&
      !/<(?!\/?(?:strong|b|em|i)\b)/i.test(sentence) &&
      (sentence.match(/<\w/g) ?? []).length === (sentence.match(/<\//g) ?? []).length) {
    const remaining = paragraph.slice(sentence.length).trimStart();
    const overview = opening[1] + (remaining ? opening[2] + remaining + "</p>" : "") + body.slice(opening[0].length);
    return { summary: raw.startsWith(first.slice(4)) && /^The /i.test(first) ? first.slice(4) : first, overview: overview.trim() };
  }
  // Keep independent CMS text intact, including long copy without an article.
  const repeated = raw.match(/^(.{12,100}?[.!?])(?:\s+\1)+$/i);
  return { summary: repeated ? repeated[1] : raw, overview: body };
}

export function removeLeadingSummaryHtml(html: string, summary: string) {
  const target = plainContent(summary);
  if (target.length < 40) return html;
  const blocks = [...html.matchAll(/<(h[1-6]|p)\b[^>]*>[\s\S]*?<\/\1>/gi)];
  if (!blocks.length || blocks[0].index === undefined) return html;

  let end = 0;
  let consumed = "";
  let removed = false;
  for (const block of blocks) {
    if (block.index !== end) break;
    const text = plainContent(block[0]);
    if (!text) {
      end += block[0].length;
      continue;
    }
    const next = `${consumed} ${text}`.trim();
    if (!target.startsWith(next) && !next.startsWith(target)) break;
    consumed = next;
    end = block.index + block[0].length;
    removed = true;
    if (consumed.length >= target.length) break;
  }
  return removed ? html.slice(end).trim() : html;
}

function removeLegacyContactBlocks(html: string) {
  return html.replace(/<(p|div|li)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (match, tag, attrs, body) => {
    const text = body.replace(/<[^>]+>/g, " ");
    const hasContactValue =
      /(?:\+?\d[\d\s().-]{8,}\d|[\w.+-]+@[\w.-]+\.\w+)/i.test(text);
    const isContactIconOnly = /^[\s☎✉📞📧️]+$/u.test(text);
    return hasContactValue || isContactIconOnly
      ? ""
      : `<${tag}${attrs}>${body}</${tag}>`;
  });
}

export function readableProductArticle(html: string) {
  return removeLegacyContactBlocks(removeLegacyBlogEmbed(html))
    .replace(/inquiry now/gi, "")
    .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, "")
    .replace(/<a\b[^>]*>\s*<img\b[^>]*>\s*<\/a>/gi, "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "")
    .replace(/<ul>\s*<\/ul>/gi, "")
    .trim();
}

/**
 * Strip WordPress chrome that does not belong in city/export body copy:
 * mid-article product images (product media lives on Related product),
 * contact CTAs (quote form is separate), empty spacer blocks, and the
 * common “Ovierview” typo from the import.
 */
function stripLocationBodyChrome(html: string) {
  return removeLegacyContactBlocks(removeLegacyBlogEmbed(html))
    .replace(/inquiry now/gi, "")
    .replace(/<(h[1-6])\b[^>]*>\s*ovierview\s*<\/\1>/gi, "<$1>Overview</$1>")
    .replace(
      /<(h[1-6])\b[^>]*>\s*(?:contact\s+with\s+us|feel\s+free\s+to\s+write[^<]*?anytime)\s*<\/\1>/gi,
      "",
    )
    .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, "")
    .replace(/<a\b[^>]*>\s*<img\b[^>]*>\s*<\/a>/gi, "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/\sclass="[^"]*elementor[^"]*"/gi, "")
    .replace(/\sdata-(?:start|end|element_type|id|settings|widget_type)="[^"]*"/gi, "")
    .replace(/<(h[1-6]|p|div|span|strong|em|ul|ol|li)\s+>/gi, "<$1>")
    .replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "")
    .replace(/<ul>\s*<\/ul>/gi, "")
    .replace(/(?:&nbsp;|\s){2,}/g, " ")
    .replace(/(?:\s*\n){3,}/g, "\n\n")
    .trim();
}

/**
 * Imported location pages occasionally contain copy from the Bihar template.
 * Keep the public page aligned with its saved location until the CMS record is
 * manually corrected, and remove imported blog-card / mid-body image markup.
 */
export function normalizeLocationBody(html: string, locationName: string) {
  const cleaned = stripLocationBodyChrome(cleanPageMedia(html));
  const location = locationName.trim();
  if (!location) return cleaned;
  const area = location.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const localFactory = new RegExp(`manufacturers?(?: (?:and|&(?:amp;)?) suppliers?)? in ${area}\\b`, "gi");
  return cleaned
    .replace(/\bBihar(?:\s+Sharif)?\b/gi, location)
    .replace(localFactory, `suppliers for ${location}`)
    .replace(/<li\b[^>]*>(?:(?!<\/li>)[\s\S])*?(?:wide delivery:|strong logistics network)(?:(?!<\/li>)[\s\S])*?<\/li>/gi, "")
    .replace(/we guarantee quality, fast delivery, and complete support/gi, "contact our Faridabad team to confirm specifications, delivery and support");
}

/** Remove the imported export banner and final pitch duplicated by the page layout. */
export function normalizeExportBody(html: string, country: string, productLine: string) {
  // Keep the WordPress wording. City-specific replacements and delivery
  // filters do not apply to export markets.
  let body = cleanPageMedia(removeLegacyBlogEmbed(html));
  if (!country.trim() || !productLine.trim()) return body;
  const topics = ["suppliers for", "manufacturer in", "manufacturers in", "manufacturers & suppliers in"]
    .map(phrase => plainContent(productLine + " " + phrase + " " + country));
  for (let i = 0; i < 2; i++) {
    const heading = body.match(/^<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>\s*/i);
    if (!heading || /<a\b/i.test(heading[2]) ||
        !topics.includes(plainContent(copyText(heading[2])).replace(/^(trusted|leading) /, ""))) break;
    body = body.slice(heading[0].length);
  }
  const last = body.match(/<h([1-6])\b[^>]*>((?:(?!<\/h[1-6]>)[\s\S])*)<\/h\1>\s*<p\b[^>]*>((?:(?!<\/p>)[\s\S])*)<\/p>$/i);
  if (last) {
    const heading = plainContent(last[2]);
    const pitch = plainContent(last[3]);
    if (/^(contact|connect with) /.test(heading) && heading.includes(plainContent(productLine))
      && heading.includes(plainContent(country)) && /\b(?:contact us|reach out|get in touch|quote|quotation|consultation|call us)\b/.test(pitch)
      && !/\d|<(?:a|code)\b/i.test(last[3])) {
      const remaining = last[3].replace(
        /(^|[.!?](?:\s+|<br\s*\/?>))(?:contact us (?:today|now) for|reach out to us today|get in touch with (?:us today|our team today))\b(?:[^<>.!?]|<strong>[^<>.!?]*<\/strong>)*[.!?]/gi,
        "$1",
      ).trim();
      if (remaining !== last[3].trim()) {
        body = body.slice(0, last.index).trim() + (remaining ? "<p>" + remaining + "</p>" : "");
      }
    }
  }
  return body;
}

export function normalizeSeoDescription(value: string | null | undefined) {
  const clean = (value ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const words = clean.split(" ");
  for (let size = Math.min(18, Math.floor(words.length / 2)); size >= 4; size -= 1) {
    const first = words.slice(0, size).join(" ").toLowerCase();
    const second = words.slice(size, size * 2).join(" ").toLowerCase();
    if (first === second) return words.slice(size).join(" ");
  }
  return clean;
}

/**
 * Spec tables belong in the dedicated Specifications editor. Keep them out of
 * overview HTML so the same Parameter rows are not edited in two places.
 */
export function stripSpecTablesFromHtml(html: string) {
  return html.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, "");
}

/**
 * Product images and related blog cards have their own CMS blocks. Keep them
 * out of the product description so editing copy cannot accidentally publish
 * duplicate media or blog markup.
 */
export function normalizeProductEditorHtml(html: string) {
  return stripSpecTablesFromHtml(
    removeLegacyContactBlocks(removeLegacyBlogEmbed(html)),
  )
    .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "")
    .trim();
}

/**
 * WordPress imported related-post cards as links inside the product body.
 * Keep that relationship, but render the cards through the CMS instead of
 * leaving their markup inside the product article.
 */
export function linkedArticlePaths(html: string) {
  const paths: string[] = [];
  const anchors = html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi);
  for (const anchor of anchors) {
    const href = anchor[1];
    if (!href) continue;
    try {
      const url = new URL(href, "https://jyotihydraulic.com");
      const host = url.hostname.toLowerCase().replace(/^www\./, "");
      if (host !== "jyotihydraulic.com") continue;
      const path = url.pathname.replace(/^\/+|\/+$/g, "");
      if (path && !paths.includes(path)) paths.push(path);
    } catch {
      // Ignore malformed imported anchors; they should not break the page.
    }
  }
  return paths;
}

function normalizedHeading(value: string) {
  return value.replace(/<[^>]+>/g, " ").toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}

/**
 * The public article header already renders the post title. Imports also
 * placed that title as the first heading inside the saved article body.
 */
export function removeOpeningArticleTitle(html: string, title: string) {
  const expected = normalizedHeading(title);
  return html.replace(
    /^\s*<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/i,
    (match, _level, heading) => {
      const actual = normalizedHeading(heading);
      if (!actual || !expected) return match;
      const shortest = Math.min(actual.length, expected.length);
      return shortest >= 18 &&
        (actual.includes(expected.slice(0, shortest)) ||
          expected.includes(actual.slice(0, shortest)))
        ? ""
        : match;
    },
  );
}

/**
 * Keeps the opening product introduction for the hero overview. Everything
 * from the first actual section heading onward remains in the Overview tab.
 * This prevents the short hero copy from being repeated below the gallery.
 */
export function splitProductIntroduction(html: string, productTitle: string) {
  const title = normalizedHeading(productTitle);
  const headings = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
  const boundary = headings.find((heading) => {
    const candidate = normalizedHeading(heading[1] ?? "");
    return !candidate || !title || !candidate.startsWith(title.slice(0, 18));
  });
  if (!boundary || boundary.index === undefined) {
    return { introductionHtml: html, detailHtml: "" };
  }
  return {
    introductionHtml: html.slice(0, boundary.index),
    detailHtml: html.slice(boundary.index),
  };
}
