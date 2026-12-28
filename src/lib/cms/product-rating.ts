export function productAggregateRating(
  rating?: number | null,
  count?: number | null,
) {
  // Older products have a star badge but no recorded customer count.
  if (rating == null || !Number.isFinite(rating) || rating < 1 || rating > 5 ||
      count == null || !Number.isSafeInteger(count) || count < 1) return undefined;
  return {
    "@type": "AggregateRating",
    ratingValue: rating,
    ratingCount: count,
    bestRating: 5,
    worstRating: 1,
  };
}
