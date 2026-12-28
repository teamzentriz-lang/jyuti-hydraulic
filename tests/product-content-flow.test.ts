import assert from "node:assert/strict";
import test from "node:test";
import { readProductScalars } from "../src/lib/cms/product-save";
import { productAggregateRating } from "../src/lib/cms/product-rating";
import { sanitizeRichText } from "../src/lib/sanitize";
import {
  linkedArticlePaths,
  normalizeExportBody,
  productCopy,
  normalizeProductEditorHtml,
  normalizeProductSummary,
  removeOpeningArticleTitle,
  removeLeadingSummaryHtml,
  readableProductArticle,
  splitProductIntroduction,
} from "../src/lib/cms/product-article";
import { readPageScalars } from "../src/lib/cms/page-save";
import { cleanCategoryEditorBody } from "../src/lib/cms/legacy-product-listing";
import { parseResource, readFormData } from "../src/lib/cms/resources";
import { cleanPageMedia, pagePhotoId } from "../src/lib/cms/page-photos";
import { normalizeLocationBody } from "../src/lib/cms/product-article";

test("city pages use the first WordPress photo and clean Elementor heading variants", () => {
  const id = "7e43c12c-7d5a-41e5-af5a-db33b04f3ea6";
  const html = '<img src="/api/media/' + id + '" /><p>Rated bore 50 mm.</p>' +
    '<a href="/other/"><img src="/api/media/33b573a4-9f4b-4ee0-9118-a3880cddb305" /></a>' +
    "<h2>Add Your Heading Text Here</h2><h3><strong>Add your heading tags here</strong></h3>";
  assert.equal(pagePhotoId(html), id);
  assert.equal(normalizeLocationBody(html, "Chennai"), "<p>Rated bore 50 mm.</p>");
});

test("export media cleanup leaves the surrounding article and real headings intact", () => {
  const html = '<h2>Specifications</h2><video src="movie.mp4"></video><iframe src="clip"></iframe><p>inquiry now</p><p>Stroke 80 mm.</p>';
  assert.equal(cleanPageMedia(html), "<h2>Specifications</h2><p>Stroke 80 mm.</p>");
});

test("product rating markup uses the submitted customer count and average", () => {
  const saved = readProductScalars(productForm({ rating: "4.75", ratingCount: "12" }));
  assert.deepEqual(productAggregateRating(saved.rating, saved.ratingCount), {
    "@type": "AggregateRating", ratingValue: 4.75, ratingCount: 12, bestRating: 5, worstRating: 1,
  });
  const old = readProductScalars(productForm({ rating: "5" }));
  assert.equal(old.ratingCount, null);
  assert.equal(productAggregateRating(old.rating, old.ratingCount), undefined);
  assert.equal(productAggregateRating(null, 2), undefined);
  assert.equal(productAggregateRating(5, 0), undefined);
});

test("CMS rejects invalid averages and unpaired or invalid counts", () => {
  for (const count of ["0", "-1", "1.5", "2147483648", "invalid"]) {
    assert.throws(() => readProductScalars(productForm({ rating: "5", ratingCount: count })), /Customer rating count/);
  }
  for (const rating of ["", "0", "5.1"]) {
    assert.throws(() => readProductScalars(productForm({ rating, ratingCount: "3" })), /Product rating/);
  }
});

function productForm(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    title: "Worm Gear Screw Jack 100 Ton",
    slug: "worm-gear-screw-jack-100-ton",
    path: "products/worm-gear-screw-jack-100-ton",
    summary: "Summary",
    overview: "<p>Overview</p>",
    sortOrder: "0",
    status: "published",
    ...overrides,
  };
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

test("product Overview keeps editor line breaks, heading emphasis and lists on save", () => {
  const overview = '<div>Product summary</div><div>New description</div><h2><i>Key features</i></h2><ul><li><b>High pressure</b></li></ul>';
  const parsed = readProductScalars(productForm({ overview, body: "<p>Previous description</p>" }));
  assert.equal(sanitizeRichText(parsed.overview), '<div>Product summary</div><div>New description</div><h2><em>Key features</em></h2><ul><li><strong>High pressure</strong></li></ul>');
});

test("category form preserves separate search and social metadata on save", () => {
  const form = productForm({
    subtitle: "Catalogue", seoTitle: "Hydraulic Cylinders | Jyoti",
    seoDescription: "Call +91 9541424317 for cylinder prices.",
    focusKeyword: "cylinder", canonicalUrl: "https://jyotihydraulic.com/products/hydraulic-cylinders/",
    ogTitle: "Cylinder sharing title", ogDescription: "Social description",
    twitterTitle: "Cylinder X title", twitterDescription: "X description",
    robotsFollow: "on",
  });
  const category = parseResource("product-categories", readFormData("product-categories", form));
  for (const key of ["seoTitle", "seoDescription", "canonicalUrl", "focusKeyword",
    "ogTitle", "ogDescription", "twitterTitle", "twitterDescription"]) {
    assert.equal(category[key], form.get(key));
  }
  assert.equal(category.robotsIndex, false);
  assert.equal(category.robotsFollow, true);
});

test("category editor removes imported cards and preserves the paragraphs either side", () => {
  const intro = "<p>Cylinder selection.</p>";
  const article = '<p>Installation notes.</p><img src="/diagram.png">';
  const card = '<a href="/products/cylinder/"><img src="/card.jpg">Double Acting Cylinder</a><a href="/products/cylinder/">Read More</a> inquiry now<p></p>';
  assert.equal(cleanCategoryEditorBody(intro + "<h2>Our Products</h2>" + card.repeat(2) + article), intro + article);
  const ordinary = "<h2>Our Products</h2>" + article;
  assert.equal(cleanCategoryEditorBody(ordinary), ordinary);
});

test("category editor removes nested WordPress cards with different image and CTA targets", () => {
  const intro = '<p>Power pack sizing.</p><img src="/diagram.png">';
  const card = '<a href="/old/image-target/"><img src="/pack.png">12V DC Hydraulic Power Pack<p></p>Description <a href="/products/12v/">Read More</a> inquiry now<p></p></a>';
  const article = '<h2>Overview</h2><p>24V systems are also available.</p>';
  assert.equal(cleanCategoryEditorBody(intro + "<h2>Our Products</h2>" + card.repeat(2) + article), intro + article);
  assert.equal(cleanCategoryEditorBody(article), article);
});

test("product summary is reduced to a usable public excerpt", () => {
  const summary = "Long imported content. ".repeat(500);
  const parsed = readProductScalars(productForm({ summary }));
  assert.ok(parsed.summary.length <= 320);
  assert.doesNotMatch(parsed.summary, /Long imported content\.\s+Long imported content\./);
});

test("article body removes only an imported opening duplicate title", () => {
  const title = "How to Select the Right Hydraulic Pump for an Industrial Power Pack? | Jyoti Hydraulic";
  const body =
    "<h2>How to Select the Right Hydraulic Pump for an Industrial Power Pack?</h2><p>Choose the pump by pressure and flow.</p><h2>Selection factors</h2><p>Check duty cycle.</p>";
  const result = removeOpeningArticleTitle(body, title);
  assert.doesNotMatch(result, /^\s*<h2>How to Select/i);
  assert.match(result, /Selection factors/);
});

test("article body keeps a meaningful opening heading", () => {
  const body = "<h2>Selection factors</h2><p>Check duty cycle.</p>";
  assert.equal(
    removeOpeningArticleTitle(body, "Hydraulic Pump Buying Guide"),
    body,
  );
});

test("public product article keeps content after contact calls to action", () => {
  const html =
    "<p>Intro</p><p>Get in Touch</p><h2>Working Principle</h2><p>Important technical details.</p>";
  const result = readableProductArticle(html);
  assert.match(result, /Working Principle/);
  assert.match(result, /Important technical details/);
});

test("public product article removes an imported inline blog card", () => {
  const html =
    '<p>Product conclusion.</p><p>Blogs</p><h2>Industrial Baling Solutions</h2><p>Summary</p><p>Read More</p><h2>Worm Gear Guide</h2><p>Summary</p><p>Read More</p>';
  const result = readableProductArticle(html);
  assert.match(result, /Product conclusion/);
  assert.doesNotMatch(result, /Industrial Baling Solutions|Worm Gear Guide|Read More/);
});

test("legacy related blog links remain available for CMS cards", () => {
  const paths = linkedArticlePaths(
    '<a href="https://jyotihydraulic.com/worm-gear-guide/">Guide</a><a href="/worm-gear-guide/">Duplicate</a><a href="https://example.com/nope/">External</a>',
  );
  assert.deepEqual(paths, ["worm-gear-guide"]);
});

test("product editor keeps blog cards and images outside the description", () => {
  const result = normalizeProductEditorHtml(
    '<p>Product copy</p><p>Blogs</p><figure><img src="/blog.jpg" /></figure><p>Read More</p><h2>Details</h2><p>Technical copy</p><img src="/product.jpg" />',
  );
  assert.match(result, /Product copy/);
  assert.match(result, /Technical copy/);
  assert.doesNotMatch(result, /Blogs|Read More|blog\.jpg|product\.jpg/);
});

test("product editor removes a complete trailing blog section with headings", () => {
  const result = normalizeProductEditorHtml(
    '<p>Product copy</p><div>Blogs</div><h2>First blog</h2><p>Read More</p><h2>Second blog</h2><p>Read More</p>',
  );
  assert.equal(result, "<p>Product copy</p>");
});

test("product content removes imported contact blocks", () => {
  const result = readableProductArticle(
    "<p>Useful product copy.</p><p>📞 +91 9541424317<br />✉ jyotihydraulic@gmail.com</p><h2>Working Principle</h2><p>Technical content.</p>",
  );
  assert.match(result, /Useful product copy/);
  assert.match(result, /Technical content/);
  assert.doesNotMatch(result, /9541424317|jyotihydraulic@gmail.com/);
});

test("product content removes standalone contact icon blocks", () => {
  const result = readableProductArticle(
    "<p>Useful product copy.</p><p>📞</p><p>✉️</p><h2>Details</h2><p>Technical content.</p>",
  );
  assert.doesNotMatch(result, /📞|✉/);
  assert.match(result, /Useful product copy|Technical content/);
});

test("summary cleanup removes imported contact details and CTAs", () => {
  const result = normalizeProductSummary(
    "Product copy. Get Your Quote Instantly 📞 +91 9541424317 ✉ jyotihydraulic@gmail.com",
  );
  assert.equal(result, "Product copy.");
});

test("overview does not repeat the summary opening", () => {
  const html =
    "<h2>Worm Gear Screw Jack 50 Ton</h2><p>Product introduction for controlled lifting.</p><p>Choose the right capacity for your machine.</p><h2>Working Principle</h2><p>Technical details remain visible.</p>";
  const result = removeLeadingSummaryHtml(
    html,
    "Worm Gear Screw Jack 50 Ton Product introduction for controlled lifting. Choose the right capacity for your machine.",
  );
  assert.doesNotMatch(result, /Product introduction/);
  assert.match(result, /Working Principle|Technical details/);
});

test("product introduction is shown separately from detailed sections", () => {
  const split = splitProductIntroduction(
    "<h2>Worm Gear Screw Jack 100 Ton</h2><p>Short introduction.</p><h2>Working Principle</h2><p>Detailed content.</p>",
    "Worm Gear Screw Jack 100 Ton",
  );
  assert.match(split.introductionHtml, /Short introduction/);
  assert.doesNotMatch(split.introductionHtml, /Detailed content/);
  assert.match(split.detailHtml, /Working Principle/);
  assert.match(split.detailHtml, /Detailed content/);
});

test("page excerpts accept long imported copy", () => {
  const data = productForm({
    pageType: "custom",
    excerpt: "Imported page excerpt. ".repeat(500),
    shortDescription: "Imported short description. ".repeat(500),
    body: "<p>Page body</p>",
  });
  const parsed = readPageScalars(data);
  assert.ok(parsed.excerpt.length > 2_000);
  assert.ok(parsed.shortDescription.length > 2_000);
});

test("blog excerpts accept long imported copy", () => {
  const data = new FormData();
  data.set("title", "Long blog post");
  data.set("slug", "long-blog-post");
  data.set("excerpt", "Imported blog excerpt. ".repeat(500));
  data.set("body", "<p>Complete blog body</p>");
  data.set("status", "published");
  const parsed = parseResource("posts", readFormData("posts", data));
  assert.ok(String(parsed.excerpt).length > 2_000);
});

test("50 Ton summary keeps one introduction and moves mechanism details to Overview", () => {
  const title = "Worm Gear Screw Jack 50 Ton";
  const intro = title + " from Jyoti Hydraulic is a mechanical lifting product for industrial applications requiring controlled movement of heavy loads.";
  const detail = "A worm gear and screw mechanism converts rotary input into linear travel, supporting lifting, lowering and positioning within a properly engineered assembly.";
  const overview = "<h2>" + title + "</h2>\n\t<p>The " + intro.replace(title, "<strong>" + title + "</strong>") + " " + detail + "</p><p>Check the required travel.</p>";
  const saved = readProductScalars(productForm({title, summary: intro + " " + detail, overview}));
  assert.equal(saved.summary, intro);
  assert.equal(saved.overview, "<p>" + detail + "</p><p>Check the required travel.</p>");
  const again = readProductScalars(productForm({title, summary: saved.summary, overview: saved.overview}));
  assert.equal(again.overview, saved.overview);
  assert.equal(again.summary, saved.summary);
});

test("a partial summary match cannot delete extra product specifications", () => {
  const summary = "The jack provides controlled movement of heavy loads.";
  const overview = "<p>" + summary + " Rated travel is 250 mm.</p>";
  assert.equal(readProductScalars(productForm({summary, overview})).overview, overview);
});

test("WordPress article excerpts move only a complete opening sentence and preserve detail", () => {
  const first = "Jyoti Hydraulic manufactures cylinders for industrial lifting equipment.";
  const detail = "The standard bore is 50 mm. ".repeat(100);
  const heading = "<h2>Cylinder Manufacturers in India\n</h2>";
  const html = heading + "<p><strong>Jyoti Hydraulic</strong>" + first.slice(15) + " " + detail + "</p>";
  const summary = ("Cylinder Manufacturers in India " + first + " " + detail).slice(0, 1999) + "\u2026";
  const result = productCopy("Cylinders", summary, html);
  assert.equal(result.summary, first);
  assert.equal(result.overview, heading + "<p>" + detail + "</p>");
  assert.deepEqual(productCopy("Cylinders", result.summary, result.overview), result);
});

test("an independent summary and links survive product cleanup", () => {
  const overview = '<p>See the <a href="/catalogue/">catalogue</a> for dimensions.</p>';
  const summary = "Special tooling is available for this assembly. Please specify travel.";
  assert.deepEqual(productCopy("Jacks", summary, overview), { summary, overview });
});

test("export contact cleanup preserves delivery and product wording from WordPress", () => {
  const details = "<ul><li>Wide delivery: Dhaka and Khulna</li></ul>";
  const pitch = "<h3>Contact the Best Screw Jack Manufacturer in Bangladesh</h3>";
  const copy = "We supply screw jacks in Bangladesh.";
  const result = normalizeExportBody(details + pitch + "<p>" + copy + " Contact us today for a free quote.</p>", "Bangladesh", "Screw Jack");
  assert.equal(result, details + "<p>" + copy + "</p>");
});

test("export cleanup keeps local details and removes duplicated headings and closing pitch", () => {
  const body = "<p>Single-acting cylinders for Dhaka.</p><h3>Applications</h3><ul><li>Marine equipment</li></ul>";
  const input = "<h2>Hydraulic Cylinder Manufacturer in Bangladesh</h2> <h3>Trusted Hydraulic Cylinder suppliers for Bangladesh</h3>" + body +
    "<h3>Contact the Best Hydraulic Cylinder suppliers for Bangladesh</h3><p>Contact us today for a free quote.</p>";
  const clean = (html: string) => normalizeExportBody(html, "Bangladesh", "Hydraulic Cylinder");
  assert.equal(clean(input), body);
  assert.equal(clean(body), body);
  const technical = body + "<h3>Contact requirements for Hydraulic Cylinder in Bangladesh</h3><p>For a quote specify the 50 mm bore.</p>";
  assert.equal(clean(technical), technical);
});
