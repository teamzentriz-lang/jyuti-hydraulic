/**
 * Stable browser URL for CMS media.
 * - Absolute http(s) URLs (R2 / CDN) are returned as-is.
 * - Relative local paths use `/api/media/{id}` so local + R2 rows share one delivery path.
 */
export function mediaDeliveryUrl(item: { id: string; url: string }) {
  if (/^https?:\/\//i.test(item.url)) return item.url;
  return `/api/media/${item.id}`;
}

export function isPlaceholderMedia(item: { url: string; legacyUrl?: string | null }) {
  if (item.legacyUrl) return false;
  return item.url === "/placeholders/product.svg" || item.url.startsWith("/placeholders/");
}
