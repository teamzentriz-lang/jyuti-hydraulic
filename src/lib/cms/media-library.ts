/**
 * Pure helpers for CMS Media Library listing / thumbnails.
 * Kept free of DB imports so unit tests can cover R2 + local behavior.
 */

import { mediaDeliveryUrl } from "@/lib/media-url";

export type CmsMediaListRow = {
  id: string;
  url: string;
  filename: string;
  originalName?: string | null;
  alt?: string | null;
  mimeType: string;
  storageDriver: "local" | "r2";
  size?: number | null;
  createdAt?: Date | string | null;
  legacyUrl?: string | null;
};

/** Sort key: R2 first, then newest createdAt. */
export function mediaLibrarySortRank(row: CmsMediaListRow): [number, number] {
  const driverRank = row.storageDriver === "r2" ? 0 : 1;
  const created = row.createdAt ? new Date(row.createdAt).getTime() : 0;
  return [driverRank, -created];
}

export function sortMediaLibraryRows<T extends CmsMediaListRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const [da, ta] = mediaLibrarySortRank(a);
    const [db, tb] = mediaLibrarySortRank(b);
    if (da !== db) return da - db;
    return ta - tb;
  });
}

export function matchesMediaSearch(row: CmsMediaListRow, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const haystacks = [row.filename, row.alt ?? "", row.originalName ?? ""];
  return haystacks.some((value) => value.toLowerCase().includes(needle));
}

export function paginateMediaLibraryRows<T extends CmsMediaListRow>(
  rows: T[],
  page: number,
  pageSize: number,
): { rows: T[]; total: number; page: number; pageSize: number } {
  const safePage = Math.max(1, page);
  const safeSize = Math.max(1, pageSize);
  const sorted = sortMediaLibraryRows(rows);
  const start = (safePage - 1) * safeSize;
  return {
    rows: sorted.slice(start, start + safeSize),
    total: sorted.length,
    page: safePage,
    pageSize: safeSize,
  };
}

/** Thumbnail URL for CMS list/picker — never invents paths. */
export function cmsMediaThumbnailUrl(row: Pick<CmsMediaListRow, "id" | "url" | "legacyUrl">): string {
  return mediaDeliveryUrl({
    id: row.id,
    url: row.url,
    legacyUrl: row.legacyUrl,
  });
}

/** Safe label when an image fails to load in the CMS. */
export function cmsMediaThumbFallbackLabel(mimeType: string, failed: boolean): string {
  if (failed) return "N/A";
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType.startsWith("video/")) return "Video";
  return "File";
}
