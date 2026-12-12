/**
 * Stable browser URL for CMS media (local + R2).
 *
 * Priority when a media UUID exists:
 * 1. Absolute non-WordPress URL already stored on the row (R2 / CDN)
 * 2. Static `/brand/` assets
 * 3. `/api/media/{id}` (streams local bytes or redirects R2)
 *
 * WordPress `/wp-content/uploads/` URLs are never preferred when a media id
 * is available — the delivery API (or R2 public URL) is the source of truth.
 */
export function isWordPressUploadUrl(url: string) {
  return /\/wp-content\/uploads\//i.test(url);
}

/**
 * Public object URL for an R2 media row. Never returns a WordPress upload URL.
 * Uses the stored absolute non-WP URL when present; otherwise R2_PUBLIC_URL + key.
 */
export function r2PublicObjectUrl(
  storageKey: string,
  storedUrl: string,
  publicBase: string | undefined = process.env.R2_PUBLIC_URL,
): string | null {
  if (/^https?:\/\//i.test(storedUrl) && !isWordPressUploadUrl(storedUrl)) {
    return storedUrl;
  }
  const base = publicBase?.replace(/\/$/, "");
  if (!base) return null;
  const encoded = storageKey.split("/").map(encodeURIComponent).join("/");
  return `${base}/${encoded}`;
}

/**
 * Delivery decision for GET /api/media/[id].
 * R2 rows never fall through to legacy WordPress URLs.
 */
export function resolveMediaApiDelivery(file: {
  storageDriver: "local" | "r2";
  url: string;
  storageKey: string;
  legacyUrl?: string | null;
}):
  | { kind: "r2-redirect"; url: string }
  | { kind: "r2-misconfigured" }
  | { kind: "local-legacy-redirect"; url: string }
  | { kind: "not-found" }
  | { kind: "local-stream" } {
  if (file.storageDriver === "r2") {
    const target = r2PublicObjectUrl(file.storageKey, file.url);
    if (target) return { kind: "r2-redirect", url: target };
    return { kind: "r2-misconfigured" };
  }
  return { kind: "local-stream" };
}

export function localLegacyFallbackUrl(legacyUrl: string | null | undefined): string | null {
  if (legacyUrl && /^https?:\/\//i.test(legacyUrl)) return legacyUrl;
  return null;
}

export function mediaDeliveryUrl(item: { id: string; url: string; legacyUrl?: string | null }) {
  if (item.url.startsWith("/brand/")) return item.url;

  if (/^https?:\/\//i.test(item.url) && !isWordPressUploadUrl(item.url)) {
    return item.url;
  }

  if (item.id) return `/api/media/${item.id}`;

  if (item.legacyUrl && /^https?:\/\//i.test(item.legacyUrl)) return item.legacyUrl;
  return item.url || "";
}

export function isPlaceholderMedia(item: { url: string; legacyUrl?: string | null }) {
  if (item.legacyUrl) return false;
  return item.url === "/placeholders/product.svg" || item.url.startsWith("/placeholders/");
}
