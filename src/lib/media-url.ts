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
