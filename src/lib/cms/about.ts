import { z } from "zod";
import { CmsError } from "@/db/errors";

export function isAboutPath(path: unknown) {
  return path === "about-us" || path === "about";
}

const aboutLabels = {
  button: "View products",
  whyHeading: "Why Choose Us",
  visionHeading: "VISION",
  missionHeading: "Mission",
  valuesHeading: "Our Values",
  offersHeading: "We Offer",
};

// Imported photos can be local paths or absolute URLs. New selections use library IDs.
const image = z.union([z.uuid(), z.string().regex(/^(?:https?:\/\/|\/(?!\/))/i)]);
const title = z.string().trim().max(500);
const body = z.string().trim().max(100000);
export const aboutSchema = z.object({
  welcomeTitle: title.min(1),
  intro: body,
  products: z.array(title).max(150),
  welcomeImage: image.or(z.literal("")),
  button: title,
  whyHeading: title,
  whyTitle: title,
  whyBody: body,
  whyImage: image.or(z.literal("")),
  reasons: z.array(z.object({ title, body })).max(50),
  visionHeading: title,
  vision: body,
  missionHeading: title,
  mission: body,
  valuesHeading: title,
  values: z.array(image).max(100),
  offersHeading: title,
  offers: z.array(image).max(100),
});
export type AboutContent = z.infer<typeof aboutSchema>;

export function readAbout(form: FormData): AboutContent {
  const fields = Object.fromEntries(Object.keys(aboutSchema.shape).map(key => [
    key, String(form.get("about." + key) ?? ""),
  ]));
  function list(key: string) {
    try {
      return JSON.parse(fields[key]);
    } catch {
      throw new CmsError("Could not read About Us " + key + ". Reload the page and try again.");
    }
  }
  const result = aboutSchema.safeParse({
    ...fields,
    products: fields.products.split("\n").map(line => line.trim()).filter(Boolean),
    reasons: list("reasons"),
    values: list("values"),
    offers: list("offers"),
  });
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new CmsError(`About Us ${issue.path.join(" ")}: ${issue.message}`);
  }
  const data = result.data;
  data.reasons = data.reasons.filter(reason => reason.title || reason.body);
  if (data.reasons.some(reason => !reason.title)) throw new CmsError("Each reason needs a title.");
  return data;
}

export function savedAbout(customContent: unknown) {
  const result = aboutSchema.safeParse((customContent as { about?: unknown } | null)?.about);
  return result.success ? result.data : undefined;
}

export function aboutMediaIds(about?: AboutContent) {
  if (!about) return [];
  return [about.welcomeImage, about.whyImage, ...about.values, ...about.offers]
    .filter(value => z.uuid().safeParse(value).success);
}

function plainText(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function imagesIn(html: string) {
  return [...html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((match) => match[1]);
}

function paragraphsIn(html: string) {
  return [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((match) => plainText(match[1])).filter(Boolean);
}

export function parseAbout(html: string): AboutContent {
  const valuesAt = html.search(/Our Values/i);
  const offersAt = html.search(/We Offer/i);
  const story = valuesAt > 0 ? html.slice(0, valuesAt) : html;
  const valuesHtml = valuesAt > 0 ? html.slice(valuesAt, offersAt > valuesAt ? offersAt : undefined) : "";
  const offersHtml = offersAt > 0 ? html.slice(offersAt) : "";
  const paragraphs = paragraphsIn(html);
  const storyImages = imagesIn(story);
  const welcomeTitle =
    plainText(html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || "") || "Welcome to Jyoti Hydraulic";
  const reasonTitles = [...html.matchAll(/<a\b(?![^>]*href\s*=)[^>]*>([\s\S]*?)<\/a>/gi)]
    .map((match) => plainText(match[1]))
    .filter(Boolean);

  return {
    ...aboutLabels,
    welcomeTitle,
    intro: paragraphs[0] || "",
    products: [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
      .map((match) => plainText(match[1]))
      .filter(Boolean),
    welcomeImage: storyImages[0] || "",
    whyTitle: "Elevate Your Operations with Hydraulic Power Packs",
    whyImage: storyImages[1] || "",
    whyBody: paragraphs[1] || "",
    reasons: reasonTitles.map((title, index) => ({
      title,
      body: paragraphs[index + 2] || "",
    })),
    vision: plainText(html.match(/<h4[^>]*>\s*VISION\s*<\/h4>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] || ""),
    mission: plainText(html.match(/<h4[^>]*>\s*Mission\s*<\/h4>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] || ""),
    values: imagesIn(valuesHtml),
    offers: imagesIn(offersHtml),
  };
}
